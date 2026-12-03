"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { APPOINTMENT_STATUSES, type Appointment, type AppointmentStatus } from "@fixxy/shared";
import { AppointmentTimeline } from "@/components/account/StatusTimeline";
import { Button } from "@/components/ui/Button";
import { inlineControlClasses } from "@/components/ui/Field";
import { EmptyState, Notice } from "@/components/ui/Layout";
import { Stamp } from "@/components/ui/Stamp";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { describeAppointment } from "@/lib/appointment-display";
import { formatDateTime, plural } from "@/lib/format";
import { APPOINTMENT_LABEL, APPOINTMENT_TONE, nextAppointmentStatuses } from "@/lib/status";
import { useToast } from "@/lib/toast-context";
import { StatusUpdateForm } from "./StatusUpdateForm";
import { CalendarIcon } from "@/components/ui/icons";

export function AppointmentsManagerRow({ appointment: a, onChange }: { appointment: Appointment; onChange: (a: Appointment) => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const panelId = useId();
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
          <Stamp tone={APPOINTMENT_TONE[a.status]}>{APPOINTMENT_LABEL[a.status]}</Stamp>
        </span>
      </button>
      <div id={panelId} hidden={!open} className="space-y-6 border-t border-ink-600 p-4">
        <AppointmentTimeline appointment={a} />
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-steel-400">Customer</dt>
            <dd className="text-steel-100">{view.customer}</dd>
            <dd className="font-mono text-steel-300">{view.phone}</dd>
            <dd className="text-steel-300">{a.customerEmail || "No email"}</dd>
          </div>
          <div>
            <dt className="text-steel-400">Vehicle</dt>
            <dd className="text-steel-100">{view.vehicle}</dd>
            <dt className="pt-2 text-steel-400">Requested</dt>
            <dd className="font-mono text-steel-300">{formatDateTime(a.createdAt)}</dd>
          </div>
          {view.legacy && (
            <div className="sm:col-span-2">
              <dd className="text-steel-400">Made on the old site: the time or contact details may be incomplete. Check before confirming.</dd>
            </div>
          )}
          {a.message && (
            <div className="sm:col-span-2">
              <dt className="text-steel-400">Customer note</dt>
              <dd className="text-steel-200">{a.message}</dd>
            </div>
          )}
        </dl>
        <StatusUpdateForm<AppointmentStatus>
          key={a.status}
          idPrefix={`appt-${a.id}`}
          allowed={nextAppointmentStatuses(a.status)}
          labels={APPOINTMENT_LABEL}
          onSubmit={async (status, note) => {
            const updated = await api.appointments.setStatus(a.id, status, note || undefined);
            onChange(updated);
            toast(`Booking ${updated.code} is now ${APPOINTMENT_LABEL[updated.status].toLowerCase()}.`, "success");
          }}
        />
      </div>
    </li>
  );
}

export function AppointmentsManager() {
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AppointmentStatus | "all">("all");

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await api.appointments.list());
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => (items ?? []).filter((a) => filter === "all" || a.status === filter), [items, filter]);

  if (error)
    return (
      <Notice tone="error" title="Couldn't load appointments">
        <p>{error}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void load()}>
          Try again
        </Button>
      </Notice>
    );
  if (!items) return <div className="h-40 animate-pulse bg-ink-800" aria-busy="true" aria-label="Loading appointments" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-sm text-steel-400">{plural(visible.length, "booking")}</p>
        <div className="flex items-center gap-2">
          <label htmlFor="appt-filter" className="text-sm text-steel-400">
            Show
          </label>
          <select id="appt-filter" value={filter} onChange={(e) => setFilter(e.target.value as AppointmentStatus | "all")} className={cn(inlineControlClasses(), "w-40")}>
            <option value="all">All statuses</option>
            {APPOINTMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {APPOINTMENT_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={<CalendarIcon size={26} />} title="No bookings here">{filter === "all" ? "Bookings from the website will show up here." : "No bookings have this status."}</EmptyState>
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
