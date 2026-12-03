import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { BAYS_PER_SLOT, BOOKING_WINDOW_DAYS, TIME_SLOTS, type Appointment, type CreateAppointmentInput, type DayAvailability } from "@fixxy/shared";
import { addDays } from "../common/time.js";
import { DEFAULT_NOW, createHarness, randomId, type Harness, type TestUser } from "../testutil/app.js";

// DEFAULT_NOW is Wednesday 2026-12-02 10:30 in Asia/Bangkok.
const TODAY = "2026-12-02";
const TOMORROW = "2026-12-03";
const SUNDAY = "2026-12-06";
const LAST_BOOKABLE = addDays(TODAY, BOOKING_WINDOW_DAYS); // 2027-01-01 (a Friday)

describe("appointments (e2e)", () => {
  let h: Harness;
  let admin: TestUser;
  let adminAuth: string;

  const input = (over: Partial<CreateAppointmentInput> = {}): CreateAppointmentInput => ({
    customerName: "Somchai Jaidee",
    customerPhone: "081-234-5678",
    serviceSlug: "brake",
    vehicle: "Mazda RX-7 1998",
    date: TOMORROW,
    timeSlot: "11:00",
    message: "Squealing noise",
    ...over,
  });
  const book = async (u: TestUser, over: Partial<CreateAppointmentInput> = {}) =>
    h.http().post("/api/appointments").set("Authorization", await u.bearer()).send(input(over));
  const availability = (date: string) => h.http().get("/api/appointments/availability").query({ date });
  const slot = async (date: string, time: string) => {
    const res = await availability(date).expect(200);
    const found = (res.body as DayAvailability).slots.find((s) => s.time === time);
    if (!found) throw new Error(`no slot ${time}`);
    return found;
  };
  const setStatus = async (id: string, status: string, note?: string) =>
    h.http().patch(`/api/appointments/${id}/status`).set("Authorization", adminAuth).send({ status, ...(note ? { note } : {}) });
  const cancel = async (u: TestUser, id: string) =>
    h.http().patch(`/api/appointments/${id}/cancel`).set("Authorization", await u.bearer());
  const activeIn = async (date: string, time: string): Promise<number> =>
    (await h.all("appointments")).filter((a) => a["date"] === date && a["timeSlot"] === time && a["status"] !== "cancelled").length;

  beforeAll(async () => {
    h = await createHarness();
    admin = await h.admin();
    adminAuth = await admin.bearer();
  });
  beforeEach(() => {
    h.clock.set(DEFAULT_NOW);
  });
  afterAll(async () => {
    await h.close();
  });

  describe("GET /appointments/availability", () => {
    it("is public and lists every time slot with full capacity on an empty day", async () => {
      const res = await availability("2026-12-04").expect(200);
      const body = res.body as DayAvailability;
      expect(body.date).toBe("2026-12-04");
      expect(body.closed).toBe(false);
      expect(body.slots.map((s) => s.time)).toEqual([...TIME_SLOTS]);
      for (const s of body.slots) expect(s).toEqual({ time: s.time, remaining: BAYS_PER_SLOT, available: true });
    });

    it("Sunday is closed: no slot is available", async () => {
      const body = (await availability(SUNDAY).expect(200)).body as DayAvailability;
      expect(body.closed).toBe(true);
      expect(body.slots.length).toBe(TIME_SLOTS.length);
      for (const s of body.slots) expect(s).toMatchObject({ remaining: 0, available: false });
    });

    it("slots that already started today are unavailable (Asia/Bangkok time)", async () => {
      // now = 10:30 Bangkok
      expect(await slot(TODAY, "09:00")).toMatchObject({ remaining: BAYS_PER_SLOT, available: false });
      expect(await slot(TODAY, "10:00")).toMatchObject({ remaining: BAYS_PER_SLOT, available: false });
      expect(await slot(TODAY, "11:00")).toMatchObject({ remaining: BAYS_PER_SLOT, available: true });
      expect(await slot(TODAY, "17:00")).toMatchObject({ available: true });
    });

    it("a slot becomes unavailable exactly when it starts", async () => {
      h.clock.set(new Date("2026-12-02T03:59:00Z")); // 10:59 Bangkok
      expect((await slot(TODAY, "11:00")).available).toBe(true);
      h.clock.set(new Date("2026-12-02T04:00:00Z")); // 11:00 Bangkok
      expect((await slot(TODAY, "11:00")).available).toBe(false);
      expect((await slot(TODAY, "13:00")).available).toBe(true);
    });

    it("uses the Bangkok calendar day, not UTC: 00:30 Bangkok on the 3rd is already the 3rd", async () => {
      h.clock.set(new Date("2026-12-02T17:30:00Z")); // 2026-12-03 00:30 Bangkok
      await availability("2026-12-02").expect(400); // yesterday in Bangkok
      const today = (await availability("2026-12-03").expect(200)).body as DayAvailability;
      expect(today.slots.every((s) => s.available)).toBe(true); // 00:30 -> nothing has started yet
    });

    it("window is today .. today+BOOKING_WINDOW_DAYS inclusive", async () => {
      await availability(addDays(TODAY, -1)).expect(400);
      await availability(TODAY).expect(200);
      await availability(LAST_BOOKABLE).expect(200);
      await availability(addDays(LAST_BOOKABLE, 1)).expect(400);
    });

    it.each(["", "2026-13-01", "2026-02-30", "02/12/2026", "tomorrow", "2026-12-3"])("rejects date %j with 400", async (date) => {
      await h.http().get("/api/appointments/availability").query({ date }).expect(400);
    });

    it("requires the date param", async () => {
      await h.http().get("/api/appointments/availability").expect(400);
    });

    it("counts only non-cancelled bookings against capacity", async () => {
      const date = "2026-12-08";
      const u1 = h.user();
      const u2 = h.user();
      const first = (await book(u1, { date, timeSlot: "14:00" })).body as Appointment;
      expect(await slot(date, "14:00")).toEqual({ time: "14:00", remaining: 1, available: true });
      await book(u2, { date, timeSlot: "14:00" }).then((r) => expect(r.status).toBe(201));
      expect(await slot(date, "14:00")).toEqual({ time: "14:00", remaining: 0, available: false });
      expect(await slot(date, "15:00")).toEqual({ time: "15:00", remaining: 2, available: true });
      await cancel(u1, first.id).then((r) => expect(r.status).toBe(200));
      expect(await slot(date, "14:00")).toEqual({ time: "14:00", remaining: 1, available: true });
    });
  });

  describe("POST /appointments", () => {
    it("creates a pending appointment with the full Appointment shape", async () => {
      const u = h.user("buyer@example.com");
      const res = await book(u, { date: "2026-12-09", timeSlot: "09:00", customerName: "  Somchai  " });
      expect(res.status).toBe(201);
      const a = res.body as Appointment;
      expect(a.code).toMatch(/^BK-[A-Z2-9]{6}$/);
      expect(a).toMatchObject({
        userId: u.id,
        customerName: "Somchai",
        customerEmail: "buyer@example.com",
        customerPhone: "081-234-5678",
        serviceSlug: "brake",
        vehicle: "Mazda RX-7 1998",
        date: "2026-12-09",
        timeSlot: "09:00",
        message: "Squealing noise",
        status: "pending",
      });
      expect(a.timeline).toEqual([{ status: "pending", at: DEFAULT_NOW.toISOString(), note: null }]);
      expect(a.createdAt).toBe(DEFAULT_NOW.toISOString());
    });

    it("message is optional and defaults to an empty string", async () => {
      const res = await book(h.user(), { date: "2026-12-10", timeSlot: "09:00", message: undefined });
      expect(res.status).toBe(201);
      expect(res.body.message).toBe("");
    });

    it("400 on Sunday", async () => {
      const res = await book(h.user(), { date: SUNDAY });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Sunday/);
    });

    it("400 for a slot that has already started today, but later slots today are fine", async () => {
      await book(h.user(), { date: TODAY, timeSlot: "10:00" }).then((r) => expect(r.status).toBe(400));
      await book(h.user(), { date: TODAY, timeSlot: "09:00" }).then((r) => expect(r.status).toBe(400));
      await book(h.user(), { date: TODAY, timeSlot: "16:00" }).then((r) => expect(r.status).toBe(201));
    });

    it("400 for dates in the past or beyond the booking window", async () => {
      await book(h.user(), { date: "2026-12-01" }).then((r) => expect(r.status).toBe(400));
      await book(h.user(), { date: addDays(LAST_BOOKABLE, 1) }).then((r) => expect(r.status).toBe(400));
      await book(h.user(), { date: LAST_BOOKABLE, timeSlot: "17:00" }).then((r) => expect(r.status).toBe(201));
    });

    const invalid: [string, Partial<CreateAppointmentInput> & Record<string, unknown>][] = [
      ["unknown time slot (lunch hour)", { timeSlot: "12:00" }],
      ["malformed time slot", { timeSlot: "9am" }],
      ["unknown service", { serviceSlug: "paint" as never }],
      ["blank customer name", { customerName: "  " }],
      ["bad phone", { customerPhone: "n/a" }],
      ["blank vehicle", { vehicle: "" }],
      ["impossible date", { date: "2026-02-30" }],
      ["message too long", { message: "x".repeat(2001) }],
      ["client-supplied status", { status: "confirmed" }],
      ["client-supplied userId", { userId: "NoSuchAppointment001" }],
    ];
    it.each(invalid)("400 for %s", async (_label, patch) => {
      const res = await book(h.user(), patch);
      expect(res.status).toBe(400);
    });

    it("400 for each missing required field", async () => {
      for (const field of ["customerName", "customerPhone", "serviceSlug", "vehicle", "date", "timeSlot"] as const) {
        const res = await book(h.user(), { [field]: undefined });
        expect(res.status, field).toBe(400);
      }
    });

    describe("capacity", () => {
      it(`409 once a slot holds ${BAYS_PER_SLOT} non-cancelled bookings; other slots and days unaffected`, async () => {
        const date = "2026-12-11";
        for (let i = 0; i < BAYS_PER_SLOT; i++) {
          await book(h.user(), { date, timeSlot: "13:00" }).then((r) => expect(r.status).toBe(201));
        }
        const full = await book(h.user(), { date, timeSlot: "13:00" });
        expect(full.status).toBe(409);
        expect(full.body).toMatchObject({ statusCode: 409 });
        await book(h.user(), { date, timeSlot: "14:00" }).then((r) => expect(r.status).toBe(201));
        await book(h.user(), { date: "2026-12-12", timeSlot: "13:00" }).then((r) => expect(r.status).toBe(201));
        expect(await activeIn(date, "13:00")).toBe(BAYS_PER_SLOT);
      });

      it("a cancelled booking frees its bay", async () => {
        const date = "2026-12-14";
        const u = h.user();
        const first = (await book(u, { date, timeSlot: "15:00" })).body as Appointment;
        await book(h.user(), { date, timeSlot: "15:00" }).then((r) => expect(r.status).toBe(201));
        await book(h.user(), { date, timeSlot: "15:00" }).then((r) => expect(r.status).toBe(409));
        await cancel(u, first.id).then((r) => expect(r.status).toBe(200));
        await book(h.user(), { date, timeSlot: "15:00" }).then((r) => expect(r.status).toBe(201));
      });

      it("two simultaneous requests for the last bay: exactly one 201 and one 409", async () => {
        const date = "2026-12-15";
        await book(h.user(), { date, timeSlot: "10:00" }).then((r) => expect(r.status).toBe(201)); // 1 of 2 taken
        const [a, b] = await Promise.all([book(h.user(), { date, timeSlot: "10:00" }), book(h.user(), { date, timeSlot: "10:00" })]);
        expect([a.status, b.status].sort()).toEqual([201, 409]);
        expect(await activeIn(date, "10:00")).toBe(BAYS_PER_SLOT);
      });

      it("a burst of simultaneous requests never overbooks", async () => {
        const date = "2026-12-16";
        const results = await Promise.all(Array.from({ length: 8 }, () => book(h.user(), { date, timeSlot: "11:00" })));
        expect(results.filter((r) => r.status === 201)).toHaveLength(BAYS_PER_SLOT);
        expect(results.filter((r) => r.status === 409)).toHaveLength(8 - BAYS_PER_SLOT);
        expect(await activeIn(date, "11:00")).toBe(BAYS_PER_SLOT);
      });
    });
  });

  describe("listing", () => {
    it("customers see only their own, newest first; admin sees everyone's", async () => {
      const alice = h.user();
      const bob = h.user();
      h.clock.set(new Date("2026-12-02T03:30:00Z"));
      const a1 = (await book(alice, { date: "2026-12-17", timeSlot: "09:00" })).body as Appointment;
      h.clock.set(new Date("2026-12-02T04:00:00Z"));
      const a2 = (await book(alice, { date: "2026-12-18", timeSlot: "10:00" })).body as Appointment;
      const b1 = (await book(bob, { date: "2026-12-17", timeSlot: "11:00" })).body as Appointment;
      h.clock.set(DEFAULT_NOW);

      const mine = (await h.http().get("/api/appointments").set("Authorization", await alice.bearer()).expect(200)).body as Appointment[];
      expect(mine.map((a) => a.id)).toEqual([a2.id, a1.id]);
      const all = (await h.http().get("/api/appointments").set("Authorization", adminAuth).expect(200)).body as Appointment[];
      expect(all.map((a) => a.id)).toEqual(expect.arrayContaining([a1.id, a2.id, b1.id]));
    });
  });

  describe("PATCH /appointments/:id/cancel (customer)", () => {
    const fresh = async (u: TestUser, over: Partial<CreateAppointmentInput> = {}): Promise<Appointment> =>
      (await book(u, { date: "2026-12-18", timeSlot: "09:00", ...over })).body as Appointment;
    // each test uses its own day so capacity never interferes

    it("owner can cancel a pending appointment; timeline records it", async () => {
      const u = h.user();
      const a = await fresh(u, { date: "2026-12-18" });
      h.clock.set(new Date("2026-12-02T05:00:00Z"));
      const res = await cancel(u, a.id);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("cancelled");
      expect(res.body.timeline).toEqual([
        { status: "pending", at: DEFAULT_NOW.toISOString(), note: null },
        { status: "cancelled", at: "2026-12-02T05:00:00.000Z", note: "Cancelled by customer" },
      ]);
    });

    it("owner can cancel a confirmed appointment", async () => {
      const u = h.user();
      const a = await fresh(u, { date: "2026-12-19" });
      await setStatus(a.id, "confirmed").then((r) => expect(r.status).toBe(200));
      await cancel(u, a.id).then((r) => expect(r.status).toBe(200));
    });

    it.each(["in_progress", "completed"])("409 once the appointment is %s", async (status) => {
      const u = h.user();
      const a = await fresh(u, { date: "2026-12-21" });
      await setStatus(a.id, "confirmed").then((r) => expect(r.status).toBe(200));
      await setStatus(a.id, "in_progress").then((r) => expect(r.status).toBe(200));
      if (status === "completed") await setStatus(a.id, "completed").then((r) => expect(r.status).toBe(200));
      const res = await cancel(u, a.id);
      expect(res.status).toBe(409);
      expect((await h.get("appointments", a.id))?.["status"]).toBe(status);
    });

    it("409 when already cancelled", async () => {
      const u = h.user();
      const a = await fresh(u, { date: "2026-12-22" });
      await cancel(u, a.id).then((r) => expect(r.status).toBe(200));
      await cancel(u, a.id).then((r) => expect(r.status).toBe(409));
    });

    it("someone else's appointment is 404 and stays untouched (admin must use the status endpoint)", async () => {
      const owner = h.user();
      const a = await fresh(owner, { date: "2026-12-23" });
      await cancel(h.user(), a.id).then((r) => expect(r.status).toBe(404));
      await h.http().patch(`/api/appointments/${a.id}/cancel`).set("Authorization", adminAuth).expect(404);
      expect((await h.get("appointments", a.id))?.["status"]).toBe("pending");
    });

    it("404 for unknown and malformed ids; 401 without a token", async () => {
      await cancel(h.user(), "NoSuchAppointment001").then((r) => expect(r.status).toBe(404));
      await cancel(h.user(), "nope").then((r) => expect(r.status).toBe(404));
      await h.http().patch("/api/appointments/00000000-0000-4000-8000-000000000000/cancel").expect(401);
    });
  });

  describe("PATCH /appointments/:id/status (admin)", () => {
    it("appends to the timeline with the note", async () => {
      const a = (await book(h.user(), { date: "2026-12-24", timeSlot: "09:00" })).body as Appointment;
      h.clock.set(new Date("2026-12-02T06:00:00Z"));
      const res = await setStatus(a.id, "confirmed", "See you at 9");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("confirmed");
      expect(res.body.timeline.at(-1)).toEqual({ status: "confirmed", at: "2026-12-02T06:00:00.000Z", note: "See you at 9" });
      const next = await setStatus(a.id, "in_progress");
      expect(next.body.timeline.map((e: { status: string }) => e.status)).toEqual(["pending", "confirmed", "in_progress"]);
    });

    it("rejects unknown statuses, unknown ids; cancelled is terminal", async () => {
      const a = (await book(h.user(), { date: "2026-12-24", timeSlot: "10:00" })).body as Appointment;
      await setStatus(a.id, "no_show").then((r) => expect(r.status).toBe(400));
      await setStatus("NoSuchAppointment001", "confirmed").then((r) => expect(r.status).toBe(404));
      await setStatus(a.id, "cancelled").then((r) => expect(r.status).toBe(200));
      await setStatus(a.id, "confirmed").then((r) => expect(r.status).toBe(409));
    });

    it("a customer cannot change status", async () => {
      const u = h.user();
      const a = (await book(u, { date: "2026-12-24", timeSlot: "11:00" })).body as Appointment;
      await h.http().patch(`/api/appointments/${a.id}/status`).set("Authorization", await u.bearer()).send({ status: "completed" }).expect(403);
    });
  });
  describe("legacy documents written by the old Vue app", () => {
    // Old shape: { userId, customerEmail, customerName, date, time, message, status, createdAt (Timestamp) }
    const legacy = (userId: string, over: Record<string, unknown> = {}) => ({
      userId,
      customerEmail: "old@example.com",
      customerName: "Old Customer",
      date: "2026-12-09",
      time: "14:00",
      message: "Please check the brakes",
      status: "pending",
      createdAt: Timestamp.fromDate(new Date("2026-11-20T02:00:00Z")),
      ...over,
    });

    it("reads time -> timeSlot, defaults serviceSlug to 'engine', blanks for phone/vehicle, derives the code, synthesises the timeline", async () => {
      const u = h.user();
      await h.put("appointments", "LegacyApptAbCdEfGh123", legacy(u.id));
      const list = (await h.http().get("/api/me/appointments").set("Authorization", await u.bearer()).expect(200)).body as Appointment[];
      expect(list).toEqual([
        {
          id: "LegacyApptAbCdEfGh123",
          code: "BK-FGH123",
          userId: u.id,
          customerName: "Old Customer",
          customerEmail: "old@example.com",
          customerPhone: "",
          serviceSlug: "engine",
          vehicle: "",
          date: "2026-12-09",
          timeSlot: "14:00",
          message: "Please check the brakes",
          status: "pending",
          timeline: [{ status: "pending", at: "2026-11-20T02:00:00.000Z", note: null }],
          createdAt: "2026-11-20T02:00:00.000Z",
          updatedAt: "2026-11-20T02:00:00.000Z",
        },
      ]);
    });

    it("legacy bookings count against slot capacity and show in availability", async () => {
      await h.put("appointments", "LegacyCap00000000001", legacy(randomId(28), { date: "2026-12-11", time: "15:00" }));
      await h.put("appointments", "LegacyCap00000000002", legacy(randomId(28), { date: "2026-12-11", time: "15:00" }));
      await h.put("appointments", "LegacyCap00000000003", legacy(randomId(28), { date: "2026-12-11", time: "16:00", status: "cancelled" }));
      expect(await slot("2026-12-11", "15:00")).toEqual({ time: "15:00", remaining: 0, available: false });
      expect(await slot("2026-12-11", "16:00")).toEqual({ time: "16:00", remaining: 2, available: true });
      await book(h.user(), { date: "2026-12-11", timeSlot: "15:00" }).then((r) => expect(r.status).toBe(409));
      await book(h.user(), { date: "2026-12-11", timeSlot: "16:00" }).then((r) => expect(r.status).toBe(201));
    });

    it("legacy bookings count toward the per-user caps", async () => {
      const u = h.user();
      await h.put("appointments", "LegacyUserCap00000001", legacy(u.id, { date: "2026-12-12", time: "09:00" }));
      const res = await book(u, { date: "2026-12-12", timeSlot: "10:00" });
      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/2026-12-12/);
    });

    it("admin can move a legacy booking through the workflow; the doc keeps `time` and gains a timeline", async () => {
      const u = h.user();
      await h.put("appointments", "LegacyFlow00000000001", legacy(u.id, { date: "2026-12-13" }));
      const res = await setStatus("LegacyFlow00000000001", "confirmed", "ok");
      expect(res.status).toBe(200);
      expect(res.body.timeline).toEqual([
        { status: "pending", at: "2026-11-20T02:00:00.000Z", note: null },
        { status: "confirmed", at: h.clock.now().toISOString(), note: "ok" },
      ]);
      expect(await h.get("appointments", "LegacyFlow00000000001")).toMatchObject({ time: "14:00", status: "confirmed" });
      await cancel(u, "LegacyFlow00000000001").then((r) => expect(r.status).toBe(200));
    });

    it("new bookings also write the legacy `time` field for the old admin screens", async () => {
      const a = (await book(h.user(), { date: "2026-12-15", timeSlot: "13:00" })).body as Appointment;
      expect(await h.get("appointments", a.id)).toMatchObject({ time: "13:00", timeSlot: "13:00" });
    });
  });
});
