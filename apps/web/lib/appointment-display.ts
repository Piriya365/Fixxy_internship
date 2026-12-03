import { SERVICES, type Appointment } from "@fixxy/shared";
import { formatDay } from "./format";

export interface AppointmentDisplay {
  service: string;
  /** "Thu 3 Dec, 09:00". Free-text times from the old site are shown as written. */
  when: string;
  vehicle: string;
  phone: string;
  customer: string;
  /** True when the booking came from the old site and is missing details the new form always collects. */
  legacy: boolean;
}

const clean = (value: string | null | undefined) => (typeof value === "string" ? value.trim() : "");

/**
 * Bookings made on the old site can come back with a default service, no vehicle or phone, and a free-text
 * time. Show what exists and say plainly what is missing, instead of blanks or "undefined".
 */
export function describeAppointment(a: Pick<Appointment, "serviceSlug" | "date" | "timeSlot" | "vehicle" | "customerPhone" | "customerName" | "customerEmail">): AppointmentDisplay {
  const service = SERVICES.find((s) => s.slug === a.serviceSlug)?.title ?? (clean(a.serviceSlug) || "Service to be confirmed");
  const date = clean(a.date) ? formatDay(clean(a.date)) : "";
  const time = clean(a.timeSlot);
  const when = [date, time].filter(Boolean).join(", ") || "Date to be confirmed";
  const vehicle = clean(a.vehicle);
  const phone = clean(a.customerPhone);
  const customer = clean(a.customerName) || clean(a.customerEmail) || "Customer";
  return {
    service,
    when,
    vehicle: vehicle || "Vehicle not given",
    phone: phone || "No phone number",
    customer,
    legacy: !vehicle || !phone || !/^\d{2}:\d{2}$/.test(time),
  };
}
