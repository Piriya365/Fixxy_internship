import type { ServiceSlug } from "@fixxy/shared";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/i18n/messages";
import { describeAppointment } from "./appointment-display";

const base = {
  serviceSlug: "brake" as const,
  date: "2026-12-03",
  timeSlot: "09:00",
  vehicle: "Mazda RX-7 1998",
  customerPhone: "0812345678",
  customerName: "Somchai",
  customerEmail: "a@b.co",
};

describe("describeAppointment", () => {
  it("describes a complete booking from the new form", () => {
    const v = describeAppointment(base);
    expect(v).toMatchObject({ service: "Brake Repair & Service", when: "Thu 3 Dec, 09:00", vehicle: "Mazda RX-7 1998", phone: "0812345678", customer: "Somchai", legacy: false });
  });

  it("copes with a legacy booking: unknown service, no vehicle or phone, free-text time", () => {
    const v = describeAppointment({
      ...base,
      serviceSlug: "" as never,
      vehicle: "",
      customerPhone: "",
      timeSlot: "Afternoon, around 3",
      customerName: "",
    });
    expect(v.service).toBe("Service to be confirmed");
    expect(v.vehicle).toBe("Vehicle not given");
    expect(v.phone).toBe("No phone number");
    expect(v.when).toBe("Thu 3 Dec, Afternoon, around 3");
    expect(v.customer).toBe("a@b.co");
    expect(v.legacy).toBe(true);
  });

  it("never prints undefined or blanks when fields are missing", () => {
    const v = describeAppointment({ ...base, date: "", timeSlot: undefined as never, vehicle: undefined as never, customerPhone: undefined as never });
    expect(v.when).toBe("Date to be confirmed");
    expect(JSON.stringify(v)).not.toMatch(/undefined|null/);
  });

  it("speaks Thai when given the Thai text, service names and locale", () => {
    const th = MESSAGES.th;
    const options = { locale: "th" as const, text: th.account.display, serviceTitle: (slug: ServiceSlug) => th.services[slug].title };
    const v = describeAppointment(base, options);
    expect(v.service).toBe(th.services.brake.title);
    expect(v.when).toBe("พฤหัส 3 ธ.ค., 09:00");
    const legacy = describeAppointment({ ...base, serviceSlug: "" as never, vehicle: "", customerPhone: "", date: "" }, options);
    expect(legacy).toMatchObject({ service: "รอยืนยันบริการ", vehicle: "ไม่ได้ระบุรถยนต์", phone: "ไม่มีเบอร์โทร", when: "09:00" });
  });

  it("keeps an unrecognised date as written", () => {
    expect(describeAppointment({ ...base, date: "next Tuesday" }).when).toBe("next Tuesday, 09:00");
  });
});
