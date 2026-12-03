"use client";

import { useId, useState } from "react";
import { CUSTOMER_CANCELLABLE, type Appointment } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { Stamp } from "@/components/ui/Stamp";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { describeAppointment } from "@/lib/appointment-display";
import { formatDateTime } from "@/lib/format";
import { APPOINTMENT_LABEL, APPOINTMENT_TONE } from "@/lib/status";
import { useToast } from "@/lib/toast-context";
import { AppointmentTimeline } from "./StatusTimeline";

export function AppointmentCard({
  appointment,
  defaultOpen = false,
  onChange,
}: {
  appointment: Appointment;
  defaultOpen?: boolean;
  onChange: (updated: Appointment) => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(defaultOpen);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const panelId = useId();

  const view = describeAppointment(appointment);
  const cancellable = CUSTOMER_CANCELLABLE.includes(appointment.status);

  const cancel = async () => {
    setBusy(true);
    try {
      const updated = await api.appointments.cancel(appointment.id);
      onChange(updated);
      setConfirming(false);
      toast(`Appointment ${updated.code} cancelled.`, "info");
    } catch (error) {
      // 409: it moved past the point where customers can cancel; the message explains.
      toast(errorMessage(error), "error");
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border border-ink-600 bg-ink-900">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left transition-colors hover:bg-ink-800"
      >
        <span>
          <span className="block font-display text-lg font-semibold text-steel-100">{view.service}</span>
          <span className="block font-mono text-sm text-steel-300">
            {view.when}
          </span>
          <span className="block text-sm text-steel-400">
            {view.vehicle} <span className="ml-1 font-mono text-xs">{appointment.code}</span>
          </span>
        </span>
        <span className="flex items-center gap-3">
          <Stamp tone={APPOINTMENT_TONE[appointment.status]}>{APPOINTMENT_LABEL[appointment.status]}</Stamp>
          <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden className={cn("text-steel-400 transition-transform", open && "rotate-180")}>
            <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </span>
      </button>

      <div id={panelId} hidden={!open} className="space-y-5 border-t border-ink-600 p-4">
        <AppointmentTimeline appointment={appointment} />

        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-steel-400">Customer</dt>
            <dd className="text-steel-100">{view.customer}</dd>
            <dd className="font-mono text-steel-300">{view.phone}</dd>
          </div>
          <div>
            <dt className="text-steel-400">Requested</dt>
            <dd className="font-mono text-steel-100">{formatDateTime(appointment.createdAt)}</dd>
          </div>
          {view.legacy && (
            <div className="sm:col-span-2">
              <dd className="text-steel-400">This booking was made on our old site, so some details may be missing. Call the shop to confirm the time.</dd>
            </div>
          )}
          {appointment.message && (
            <div className="sm:col-span-2">
              <dt className="text-steel-400">Your note</dt>
              <dd className="text-steel-200">{appointment.message}</dd>
            </div>
          )}
        </dl>

        {cancellable && (
          <div className="border-t border-ink-700 pt-4">
            {confirming ? (
              <div role="alertdialog" aria-label="Confirm cancellation" className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-steel-200">Cancel this booking? The bay is released for others.</p>
                <Button variant="danger" size="sm" loading={busy} onClick={cancel}>
                  Yes, cancel it
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={busy}>
                  Keep it
                </Button>
              </div>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => setConfirming(true)}>
                Cancel appointment
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
