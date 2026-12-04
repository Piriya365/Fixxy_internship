import { SERVICES, type Appointment, type ServiceSlug } from "@fixxy/shared";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import en from "@/messages/en/account.json";
import { formatDay } from "./format";
import { useServiceCopy } from "./service-copy";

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

/** The words used for missing details: the `account.display` messages. */
export type AppointmentDisplayText = typeof en.display;

export interface DescribeOptions {
  locale?: Locale;
  text?: AppointmentDisplayText;
  /** Service name for a known slug. Defaults to the English title from @fixxy/shared. */
  serviceTitle?: (slug: ServiceSlug) => string;
}

type DescribeInput = Pick<Appointment, "serviceSlug" | "date" | "timeSlot" | "vehicle" | "customerPhone" | "customerName" | "customerEmail">;

const clean = (value: string | null | undefined) => (typeof value === "string" ? value.trim() : "");

/**
 * Bookings made on the old site can come back with a default service, no vehicle or phone, and a free-text
 * time. Show what exists and say plainly what is missing, instead of blanks or "undefined".
 * Without options the text is English; components use `useDescribeAppointment()` for the current language.
 */
export function describeAppointment(a: DescribeInput, { locale = "en", text = en.display, serviceTitle }: DescribeOptions = {}): AppointmentDisplay {
  const known = SERVICES.find((s) => s.slug === a.serviceSlug);
  const service = known ? (serviceTitle ? serviceTitle(known.slug) : known.title) : clean(a.serviceSlug) || text.serviceUnknown;
  const date = clean(a.date) ? formatDay(clean(a.date), locale) : "";
  const time = clean(a.timeSlot);
  const when = [date, time].filter(Boolean).join(", ") || text.dateUnknown;
  const vehicle = clean(a.vehicle);
  const phone = clean(a.customerPhone);
  const customer = clean(a.customerName) || clean(a.customerEmail) || text.customerFallback;
  return {
    service,
    when,
    vehicle: vehicle || text.vehicleMissing,
    phone: phone || text.phoneMissing,
    customer,
    legacy: !vehicle || !phone || !/^\d{2}:\d{2}$/.test(time),
  };
}

/** `describeAppointment` in the current language (service names, dates and missing-detail words). */
export function useDescribeAppointment(): (a: DescribeInput) => AppointmentDisplay {
  const locale = useLocale();
  const t = useTranslations("account.display");
  const copy = useServiceCopy();
  const text: AppointmentDisplayText = {
    serviceUnknown: t("serviceUnknown"),
    dateUnknown: t("dateUnknown"),
    vehicleMissing: t("vehicleMissing"),
    phoneMissing: t("phoneMissing"),
    customerFallback: t("customerFallback"),
  };
  return (a) => describeAppointment(a, { locale, text, serviceTitle: (slug) => copy(slug).title });
}
