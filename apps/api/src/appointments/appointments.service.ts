import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  APPOINTMENT_TRANSITIONS,
  BAYS_PER_SLOT,
  BOOKING_WINDOW_DAYS,
  CUSTOMER_CANCELLABLE,
  MAX_ACTIVE_APPOINTMENTS_PER_USER,
  MAX_APPOINTMENTS_PER_USER_PER_DAY,
  TIME_SLOTS,
  type Appointment,
  type AppointmentStatus,
  type DayAvailability,
  type StatusEvent,
} from "@fixxy/shared";
import type { AuthUser } from "../auth/auth.types.js";
import { CLOCK, type Clock } from "../common/clock.js";
import { addDays, dayOfWeek, shopNow } from "../common/time.js";
import { toTimestamp, type DocumentData, type RawDoc } from "../firebase/firestore.js";
import { slotOf, statusOf, toAppointment, toTimeline } from "./appointment.mapper.js";
import { AppointmentsRepository } from "./appointments.repository.js";
import type { CreateAppointmentDto } from "./dto/create-appointment.dto.js";
import type { UpdateAppointmentStatusDto } from "./dto/update-appointment-status.dto.js";

const newestFirst = (a: Appointment, b: Appointment): number =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.id < b.id ? 1 : -1;

/** Non-cancelled bookings per slot (legacy `time` and new `timeSlot` both count). */
function countBySlot(docs: RawDoc[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { data } of docs) {
    if (statusOf(data) === "cancelled") continue;
    const slot = slotOf(data);
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  return counts;
}

const isSunday = (date: string): boolean => dayOfWeek(date) === 0;

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly appointments: AppointmentsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** GET /me/appointments: always only the caller's, whatever their role. */
  listMine(user: AuthUser): Promise<Appointment[]> {
    return this.listFor(user.id);
  }

  list(user: AuthUser): Promise<Appointment[]> {
    return this.listFor(user.role === "admin" ? undefined : user.id);
  }

  private async listFor(userId?: string): Promise<Appointment[]> {
    return (await this.appointments.list(userId)).map(toAppointment).sort(newestFirst);
  }

  /** Per-slot remaining bays for one day (Asia/Bangkok). Sunday is closed; slots already started today are unavailable. */
  async availability(date: string): Promise<DayAvailability> {
    const today = this.assertWithinWindow(date);
    const closed = isSunday(date);
    const used = closed ? new Map<string, number>() : countBySlot(await this.appointments.listOnDate(date));
    return {
      date,
      closed,
      slots: TIME_SLOTS.map((time) => {
        const remaining = closed ? 0 : Math.max(0, BAYS_PER_SLOT - (used.get(time) ?? 0));
        const inPast = date === today.date && time <= today.time;
        return { time, remaining, available: !closed && !inPast && remaining > 0 };
      }),
    };
  }

  /**
   * One Firestore transaction. Mutex docs for the user and the slot are read first (user, then slot), then the
   * user's appointments and the date's appointments are queried; a concurrent booking by the same user or for the
   * same slot writes the same mutex doc, so it conflicts and retries against the committed state. Hence neither
   * the per-user caps nor the last bay of a slot can be raced. Counts include legacy bookings (they use `time`).
   */
  async create(user: AuthUser, dto: CreateAppointmentDto): Promise<Appointment> {
    const nowDate = this.clock.now();
    const today = this.assertWithinWindow(dto.date);
    if (isSunday(dto.date)) throw new BadRequestException("The workshop is closed on Sundays");
    if (dto.date === today.date && dto.timeSlot <= today.time) {
      throw new BadRequestException("That time slot has already started");
    }
    const ts = toTimestamp(nowDate);

    const created = await this.appointments.transaction(async (tx) => {
      // ---- reads ----
      const touchLocks = await this.appointments.lock(tx, user.id, dto.date, dto.timeSlot);
      const mine = (await this.appointments.listForUserInTx(tx, user.id)).map((d) => d.data);
      const onDate = await this.appointments.listOnDateInTx(tx, dto.date);
      const { code, reservation } = await this.appointments.allocateCode(tx);

      // ---- decisions ----
      const sameDay = mine.filter((d) => statusOf(d) !== "cancelled" && d["date"] === dto.date).length;
      if (sameDay >= MAX_APPOINTMENTS_PER_USER_PER_DAY) {
        throw new ConflictException(
          `You already have a booking on ${dto.date}. Cancel it or choose another day (limit ${MAX_APPOINTMENTS_PER_USER_PER_DAY} per day).`,
        );
      }
      const active = mine.filter((d) => ["pending", "confirmed"].includes(statusOf(d))).length;
      if (active >= MAX_ACTIVE_APPOINTMENTS_PER_USER) {
        throw new ConflictException(
          `You already have ${MAX_ACTIVE_APPOINTMENTS_PER_USER} upcoming bookings. Cancel or complete one before booking another.`,
        );
      }
      if ((countBySlot(onDate).get(dto.timeSlot) ?? 0) >= BAYS_PER_SLOT) {
        throw new ConflictException("That time slot is fully booked");
      }

      // ---- writes ----
      const ref = this.appointments.newRef();
      const data: DocumentData = {
        userId: user.id,
        code,
        customerName: dto.customerName,
        customerEmail: user.email,
        customerPhone: dto.customerPhone,
        serviceSlug: dto.serviceSlug,
        vehicle: dto.vehicle,
        date: dto.date,
        timeSlot: dto.timeSlot,
        time: dto.timeSlot, // legacy field name, so the old admin screens keep working
        message: dto.message ?? "",
        status: "pending",
        timeline: [{ status: "pending", at: nowDate.toISOString(), note: null }],
        createdAt: ts,
        updatedAt: ts,
      };
      this.appointments.create(tx, ref, data);
      this.appointments.reserveCode(tx, reservation, ref.id);
      touchLocks();
      return { id: ref.id, data };
    });
    return toAppointment(created);
  }

  /** Admin status change, limited to APPOINTMENT_TRANSITIONS (so `cancelled` is terminal: re-opening could overbook). */
  updateStatus(id: string, dto: UpdateAppointmentStatusDto): Promise<Appointment> {
    return this.transition(id, dto.status, dto.note ?? null, () => undefined);
  }

  /** Customer self-service cancel: owner only, and only from a status in CUSTOMER_CANCELLABLE. */
  cancelOwn(user: AuthUser, id: string): Promise<Appointment> {
    return this.transition(id, "cancelled", "Cancelled by customer", (current) => {
      if (current.userId !== user.id) throw new NotFoundException("Appointment not found");
      if (!CUSTOMER_CANCELLABLE.includes(current.status)) {
        throw new ConflictException(`An appointment that is ${current.status} can no longer be cancelled`);
      }
    });
  }

  /** Read-check-write on one appointment doc inside a transaction, so concurrent changes serialise. */
  private async transition(
    id: string,
    status: AppointmentStatus,
    note: string | null,
    guard: (current: Appointment) => void,
  ): Promise<Appointment> {
    const nowDate = this.clock.now();
    const updated = await this.appointments.transaction(async (tx) => {
      const doc = await this.appointments.getInTx(tx, id);
      if (!doc) throw new NotFoundException("Appointment not found");
      const current = toAppointment(doc);
      guard(current);
      if (!APPOINTMENT_TRANSITIONS[current.status].includes(status)) {
        throw new ConflictException(`Appointment cannot change from ${current.status} to ${status}`);
      }
      const event: StatusEvent<AppointmentStatus> = { status, at: nowDate.toISOString(), note };
      const timeline = [...toTimeline(doc.data["timeline"], current.status, current.createdAt), event];
      const patch: DocumentData = { status, timeline, updatedAt: toTimestamp(nowDate) };
      this.appointments.update(tx, id, patch);
      return { id, data: { ...doc.data, ...patch } };
    });
    return toAppointment(updated);
  }

  /** 400 unless the date is within today..today+BOOKING_WINDOW_DAYS (Asia/Bangkok). Returns the shop's "now". */
  private assertWithinWindow(date: string): { date: string; time: string } {
    const today = shopNow(this.clock.now());
    const last = addDays(today.date, BOOKING_WINDOW_DAYS);
    if (date < today.date || date > last) {
      throw new BadRequestException(`date must be between ${today.date} and ${last}`);
    }
    return today;
  }
}
