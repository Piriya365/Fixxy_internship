import { useLocale, useTranslations } from "next-intl";
import type { Appointment, Order, StatusEvent } from "@fixxy/shared";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { APPOINTMENT_FLOW, ORDER_FLOW } from "@/lib/status";
import { CheckIcon } from "@/components/ui/icons";

export type StepState = "done" | "current" | "upcoming" | "cancelled";

export interface TimelineStep {
  status: string;
  label: string;
  state: StepState;
  at: string | null;
  note: string | null;
}

interface BuildInput {
  /** The happy path, in order (never includes "cancelled"). */
  flow: readonly string[];
  labels: Record<string, string>;
  status: string;
  events: readonly StatusEvent<string>[];
}

/**
 * Turn a status and its event log into the steps to draw.
 * - Normal: steps before the current one are done, the current one is highlighted, the rest are upcoming.
 *   A finished record (last step reached) has every step done.
 * - Cancelled: only the steps that were reached are shown, followed by a Cancelled step.
 */
export function buildTimelineSteps({ flow, labels, status, events }: BuildInput): TimelineStep[] {
  const lastEvent = (s: string) => [...events].reverse().find((e) => e.status === s);
  const step = (s: string, state: StepState): TimelineStep => {
    const e = lastEvent(s);
    return { status: s, label: labels[s] ?? s, state, at: e?.at ?? null, note: e?.note ?? null };
  };

  if (status === "cancelled") {
    let lastReached = 0;
    flow.forEach((s, i) => {
      if (events.some((e) => e.status === s)) lastReached = i;
    });
    return [...flow.slice(0, lastReached + 1).map((s) => step(s, "done")), step("cancelled", "cancelled")];
  }

  const currentIndex = Math.max(0, flow.indexOf(status));
  const finished = currentIndex === flow.length - 1;
  return flow.map((s, i) => {
    if (finished || i < currentIndex) return step(s, "done");
    return step(s, i === currentIndex ? "current" : "upcoming");
  });
}

/**
 * Status stepper: vertical on phones, a horizontal rail from `md` up. Colour is backed by an icon,
 * a text state for screen readers, and the current step carries aria-current.
 */
export function StatusTimeline({ steps }: { steps: TimelineStep[] }) {
  const t = useTranslations("account.timeline");
  const locale = useLocale();
  return (
    <ol aria-label={t("label")} className="flex flex-col md:flex-row">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const next = steps[i + 1];
        const lineDone = s.state === "done" && next && next.state !== "upcoming";
        return (
          <li
            key={s.status}
            data-state={s.state}
            aria-current={s.state === "current" ? "step" : undefined}
            className="relative flex gap-3 pb-6 last:pb-0 md:flex-1 md:flex-col md:gap-2 md:pb-0 md:pr-3"
          >
            <div className="flex flex-col items-center md:flex-row md:items-center">
              <span
                aria-hidden
                className={cn(
                  "z-[1] grid size-6 shrink-0 place-items-center border-2 font-mono text-xs",
                  s.state === "done" && "border-stamp-green bg-stamp-green text-on-stamp",
                  s.state === "current" && "border-orange-500 bg-ink-950 text-orange-400",
                  s.state === "upcoming" && "border-ink-600 bg-ink-950 text-steel-500",
                  s.state === "cancelled" && "border-stamp-red bg-stamp-red text-on-stamp",
                )}
              >
                {s.state === "done" && <CheckIcon size={13} weight="bold" />}
                {s.state === "current" && <span className="size-2 bg-orange-500" />}
                {s.state === "cancelled" && (
                  <svg viewBox="0 0 12 12" width="10" height="10">
                    <path d="M2 2l8 8M10 2L2 10" stroke="currentColor" strokeWidth="2" />
                  </svg>
                )}
              </span>
              {!last && (
                <span
                  aria-hidden
                  className={cn(
                    "mt-1 w-0.5 flex-1 md:ml-1 md:mt-0 md:h-0.5 md:w-auto",
                    lineDone ? "bg-stamp-green" : "bg-ink-600",
                    s.state === "current" && "bg-[repeating-linear-gradient(to_bottom,var(--color-ink-600)_0_4px,transparent_4px_8px)] md:bg-[repeating-linear-gradient(to_right,var(--color-ink-600)_0_4px,transparent_4px_8px)]",
                  )}
                />
              )}
            </div>
            <div className="min-w-0 flex-1 md:flex-none">
              <p
                className={cn(
                  "font-display text-base font-semibold leading-6",
                  s.state === "upcoming" ? "text-steel-500" : s.state === "cancelled" ? "text-stamp-red" : "text-steel-100",
                )}
              >
                {s.label}
                <span className="sr-only"> ({t(`state.${s.state}`)})</span>
              </p>
              {s.at && <p className="font-mono text-xs text-steel-400">{formatDateTime(s.at, locale)}</p>}
              {s.note && <p className="mt-0.5 text-sm text-steel-300">{s.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderTimeline({ order }: { order: Pick<Order, "status" | "timeline"> }) {
  const t = useTranslations("status.order");
  const labels = Object.fromEntries([...ORDER_FLOW, "cancelled" as const].map((s) => [s, t(s)]));
  return (
    <StatusTimeline steps={buildTimelineSteps({ flow: ORDER_FLOW, labels, status: order.status, events: order.timeline ?? [] })} />
  );
}

export function AppointmentTimeline({ appointment }: { appointment: Pick<Appointment, "status" | "timeline"> }) {
  const t = useTranslations("status.appointment");
  const labels = Object.fromEntries([...APPOINTMENT_FLOW, "cancelled" as const].map((s) => [s, t(s)]));
  return (
    <StatusTimeline
      steps={buildTimelineSteps({
        flow: APPOINTMENT_FLOW,
        labels,
        status: appointment.status,
        events: appointment.timeline ?? [],
      })}
    />
  );
}
