import { useLocale, useTranslations } from "next-intl";
import type { Appointment, AppointmentStatus, ServiceInfo } from "@fixxy/shared";
import { Stamp } from "@/components/ui/Stamp";
import { formatDay } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useServiceCopy } from "@/lib/service-copy";
import { APPOINTMENT_TONE } from "@/lib/status";

export interface TicketData {
  code?: string;
  service?: ServiceInfo | null;
  date?: string | null;
  time?: string | null;
  vehicle?: string;
  customerName?: string;
  customerPhone?: string;
  status?: AppointmentStatus;
}

export function ticketFromAppointment(a: Appointment, service: ServiceInfo | undefined): TicketData {
  return {
    code: a.code,
    service,
    date: a.date,
    time: a.timeSlot,
    vehicle: a.vehicle,
    customerName: a.customerName,
    customerPhone: a.customerPhone,
    status: a.status,
  };
}

function Row({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn(wide && "col-span-2")}>
      <dt className="text-xs text-film-muted">{label}</dt>
      <dd className="font-mono text-sm font-medium leading-snug">{children || <span className="text-film-rule">--</span>}</dd>
    </div>
  );
}

/**
 * The booking as a workshop job ticket. While you are choosing it fills in as a draft; once the
 * booking is sent it carries the booking code and a status stamp.
 */
export function JobTicket({ data, className }: { data: TicketData; className?: string }) {
  const t = useTranslations("booking.ticket");
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const copy = useServiceCopy();
  const service = data.service ? copy(data.service.slug) : null;
  const confirmed = Boolean(data.code);
  return (
    <article aria-label={t("label")} className={cn("on-film relative bg-film text-film-ink", className)}>
      <header className="flex items-center justify-between gap-3 border-b-2 border-film-ink px-4 py-3">
        <span className="font-display text-base font-bold leading-none">FIXXY MOTORSERVICE</span>
        <span className="shrink-0 whitespace-nowrap font-mono text-xs">{t("title")}</span>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4">
        <Row label={t("service")} wide>
          {service?.title}
        </Row>
        <Row label={t("date")}>{data.date ? formatDay(data.date, locale) : null}</Row>
        <Row label={t("time")}>{data.time}</Row>
        <Row label={t("vehicle")} wide>
          {data.vehicle}
        </Row>
        <Row label={t("customer")}>{data.customerName}</Row>
        <Row label={t("phone")}>{data.customerPhone}</Row>
        <Row label={t("estimate")}>{service?.priceRange}</Row>
        <Row label={t("duration")}>{service?.duration}</Row>
      </dl>

      <div className="relative border-t-2 border-dashed border-film-rule" aria-hidden>
        <span className="absolute -left-2.5 -top-2.5 size-5 rounded-full bg-ink-800" />
        <span className="absolute -right-2.5 -top-2.5 size-5 rounded-full bg-ink-800" />
      </div>

      <footer className="flex items-end justify-between gap-4 px-4 pb-4 pt-3">
        <div>
          <p className="text-xs text-film-muted">{t("code")}</p>
          {confirmed ? (
            <p className="font-mono text-2xl font-medium tracking-tight" data-testid="booking-code">
              {data.code}
            </p>
          ) : (
            <p className="max-w-[11rem] text-xs text-film-muted">{t("codePending")}</p>
          )}
        </div>
        {confirmed && data.status && (
          <Stamp tone={APPOINTMENT_TONE[data.status]} size="lg" surface="film" className="bg-film">
            {tStatus(`appointment.${data.status}`)}
          </Stamp>
        )}
      </footer>
    </article>
  );
}
