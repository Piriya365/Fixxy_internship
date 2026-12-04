"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { APPOINTMENT_STATUSES, type Appointment, type AppointmentStatus } from "@fixxy/shared";
import { AppointmentTimeline } from "@/components/account/StatusTimeline";
import { Button } from "@/components/ui/Button";
import { inlineControlClasses } from "@/components/ui/Field";
import { EmptyState, Notice } from "@/components/ui/Layout";
import { Stamp } from "@/components/ui/Stamp";
import { api } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/cn";
import { useDescribeAppointment } from "@/lib/appointment-display";
import { formatDateTime } from "@/lib/format";
import { APPOINTMENT_TONE, nextAppointmentStatuses } from "@/lib/status";
import { useToast } from "@/lib/toast-context";
import { StatusUpdateForm } from "./StatusUpdateForm";
import { CalendarIcon } from "@/components/ui/icons";

export function AppointmentsManagerRow({ appointment: a, onChange }: { appointment: Appointment; onChange: (a: Appointment) => void }) {
  const t = useTranslations("admin.appointments");
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const describeAppointment = useDescribeAppointment();
  const view = describeAppointment(a);

  return (
    <li className="border border-ink-600 bg-ink-900">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-ink-800 md:grid-cols-[9rem_10rem_minmax(0,1fr)_8rem]"
      >
        <span className="font-mono text-base font-medium text-steel-100">{a.code}</span>
        <span className="font-mono text-sm text-steel-300">
          {view.when}
        </span>
        <span className="order-3 col-span-2 min-w-0 truncate text-sm text-steel-300 md:order-none md:col-span-1">
          {view.service} <span className="text-steel-500">{view.customer}, {view.vehicle}</span>
        </span>
        <span className="justify-self-end md:justify-self-start">
          <Stamp tone={APPOINTMENT_TONE[a.status]}>{tStatus(`appointment.${a.status}`)}</Stamp>
        </span>
      </button>
      <div id={panelId} hidden={!open} className="space-y-6 border-t border-ink-600 p-4">
        <AppointmentTimeline appointment={a} />
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-steel-400">{t("customer")}</dt>
            <dd className="text-steel-100">{view.customer}</dd>
            <dd className="font-mono text-steel-300">{view.phone}</dd>
            <dd className="text-steel-300">{a.customerEmail || t("noEmail")}</dd>
          </div>
          <div>
            <dt className="text-steel-400">{t("vehicle")}</dt>
            <dd className="text-steel-100">{view.vehicle}</dd>
            <dt className="pt-2 text-steel-400">{t("requested")}</dt>
            <dd className="font-mono text-steel-300">{formatDateTime(a.createdAt, locale)}</dd>
          </div>
          {view.legacy && (
            <div className="sm:col-span-2">
              <dd className="text-steel-400">{t("legacy")}</dd>
            </div>
          )}
          {a.message && (
            <div className="sm:col-span-2">
              <dt className="text-steel-400">{t("customerNote")}</dt>
              <dd className="text-steel-200">{a.message}</dd>
            </div>
          )}
        </dl>
        <StatusUpdateForm<AppointmentStatus>
          key={a.status}
          idPrefix={`appt-${a.id}`}
          allowed={nextAppointmentStatuses(a.status)}
          label={(s) => tStatus(`appointment.${s}`)}
          onSubmit={async (status, note) => {
            const updated = await api.appointments.setStatus(a.id, status, note || undefined);
            onChange(updated);
            toast(t("updated", { code: updated.code, status: tStatus(`appointment.${updated.status}`).toLocaleLowerCase(locale) }), "success");
          }}
        />
      </div>
    </li>
  );
}

export function AppointmentsManager() {
  const t = useTranslations("admin.appointments");
  const tc = useTranslations("admin.common");
  const tStatus = useTranslations("status");
  const errorText = useErrorMessage();
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AppointmentStatus | "all">("all");

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await api.appointments.list());
    } catch (e) {
      setError(errorText(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => (items ?? []).filter((a) => filter === "all" || a.status === filter), [items, filter]);

  if (error)
    return (
      <Notice tone="error" title={t("loadError")}>
        <p>{error}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void load()}>
          {tc("tryAgain")}
        </Button>
      </Notice>
    );
  if (!items) return <div className="h-40 animate-pulse bg-ink-800" aria-busy="true" aria-label={t("loading")} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-sm text-steel-400">{t("count", { count: visible.length })}</p>
        <div className="flex items-center gap-2">
          <label htmlFor="appt-filter" className="text-sm text-steel-400">
            {tc("show")}
          </label>
          <select id="appt-filter" value={filter} onChange={(e) => setFilter(e.target.value as AppointmentStatus | "all")} className={cn(inlineControlClasses(), "w-40")}>
            <option value="all">{tc("allStatuses")}</option>
            {APPOINTMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tStatus(`appointment.${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={<CalendarIcon size={26} />} title={t("emptyTitle")}>{filter === "all" ? t("emptyAll") : t("emptyFiltered")}</EmptyState>
      ) : (
        <ul className="space-y-2">
          {visible.map((a) => (
            <AppointmentsManagerRow key={a.id} appointment={a} onChange={(u) => setItems((list) => list?.map((x) => (x.id === u.id ? u : x)) ?? null)} />
          ))}
        </ul>
      )}
    </div>
  );
}
