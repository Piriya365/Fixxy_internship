import {
  APPOINTMENT_STATUSES,
  isServiceSlug,
  type Appointment,
  type AppointmentStatus,
  type ServiceSlug,
  type StatusEvent,
} from "@fixxy/shared";
import { codeFromId } from "../common/codes.js";
import { EPOCH_ISO, isRecord, str, toIso, type RawDoc } from "../firebase/firestore.js";

/**
 * Legacy bookings have no service. "engine" (Engine Diagnostics & Repair) is the general-purpose diagnostic entry
 * in the catalogue, so it is the safest stand-in for "unspecified".
 */
export const DEFAULT_SERVICE_SLUG: ServiceSlug = "engine";

const isStatus = (v: unknown): v is AppointmentStatus => (APPOINTMENT_STATUSES as readonly unknown[]).includes(v);

export const statusOf = (data: Record<string, unknown>): AppointmentStatus => (isStatus(data["status"]) ? data["status"] : "pending");

/** Time slot of a legacy (`time`) or new (`timeSlot`) document. */
export const slotOf = (data: Record<string, unknown>): string => str(data["timeSlot"]) || str(data["time"]);

export function toTimeline(raw: unknown, status: AppointmentStatus, createdAt: string): StatusEvent<AppointmentStatus>[] {
  const events: StatusEvent<AppointmentStatus>[] = [];
  if (Array.isArray(raw)) {
    for (const e of raw) {
      if (!isRecord(e) || !isStatus(e["status"])) continue;
      events.push({ status: e["status"], at: toIso(e["at"]) ?? createdAt, note: typeof e["note"] === "string" ? e["note"] : null });
    }
  }
  return events.length > 0 ? events : [{ status, at: createdAt, note: null }];
}

/** Reads a legacy ({ userId, customerEmail, customerName, date, time, message, status, createdAt }) or new document. */
export function toAppointment({ id, data }: RawDoc): Appointment {
  const status = statusOf(data);
  const createdAt = toIso(data["createdAt"]) ?? EPOCH_ISO;
  const slug = data["serviceSlug"];
  return {
    id,
    code: str(data["code"]) || codeFromId("BK", id),
    userId: str(data["userId"]),
    customerName: str(data["customerName"]),
    customerEmail: str(data["customerEmail"]),
    customerPhone: str(data["customerPhone"]),
    serviceSlug: isServiceSlug(slug) ? slug : DEFAULT_SERVICE_SLUG,
    vehicle: str(data["vehicle"]),
    date: str(data["date"]),
    timeSlot: slotOf(data),
    message: str(data["message"]),
    status,
    timeline: toTimeline(data["timeline"], status, createdAt),
    createdAt,
    updatedAt: toIso(data["updatedAt"]) ?? createdAt,
  };
}
