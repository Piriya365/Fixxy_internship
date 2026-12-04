"use client";

import { useTranslations } from "next-intl";
import { BAYS_PER_SLOT, type DayAvailability } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Layout";
import { bayLabel } from "@/lib/booking";
import { cn } from "@/lib/cn";
import type { AvailabilityState } from "./useAvailability";

/** Bays drawn as small boxes: filled means free. */
function Bays({ remaining }: { remaining: number }) {
  return (
    <span aria-hidden className="flex gap-1">
      {Array.from({ length: BAYS_PER_SLOT }, (_, i) => (
        <span key={i} className={cn("h-2 w-4 border", i < remaining ? "border-current bg-current" : "border-current/50")} />
      ))}
    </span>
  );
}

export function SlotGrid({
  state,
  value,
  onChange,
  onRetry,
}: {
  state: AvailabilityState;
  value: string | null;
  onChange: (time: string) => void;
  onRetry: () => void;
}) {
  const t = useTranslations("booking.slots");
  if (state.status === "idle") return null;

  if (state.status === "loading") {
    return (
      <div aria-busy="true" aria-label={t("loading")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-[4.25rem] animate-pulse bg-ink-700/60" />
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <Notice tone="error" title={t("errorTitle")}>
        <p>{state.message}</p>
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3">
          {t("retry")}
        </Button>
      </Notice>
    );
  }

  const day: DayAvailability = state.data;
  if (day.closed) {
    return (
      <Notice tone="warn" title={t("closedTitle")}>
        {t("closedBody")}
      </Notice>
    );
  }

  return (
    <div role="radiogroup" aria-label={t("label")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {day.slots.map((slot) => {
        const disabled = !slot.available;
        const selected = value === slot.time && !disabled;
        const bays = bayLabel(slot, t);
        return (
          <label key={slot.time} className={cn("group block", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
            <input
              type="radio"
              name="booking-time"
              value={slot.time}
              checked={selected}
              disabled={disabled}
              onChange={() => onChange(slot.time)}
              className="peer sr-only"
              aria-label={t("slot", { time: slot.time, bays })}
            />
            <span
              className={cn(
                "flex h-[4.25rem] flex-col justify-between border px-3 py-2 transition-colors",
                "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orange-400",
                disabled && "bg-hatch border-ink-700 text-steel-500",
                !disabled && !selected && "border-ink-600 bg-ink-900 text-steel-100 group-hover:border-orange-400",
                selected && "border-orange-500 bg-orange-500 text-on-accent",
              )}
            >
              <span className="font-mono text-lg font-medium leading-none">{slot.time}</span>
              <span className="flex items-center justify-between gap-2 text-xs">
                <span>{bays}</span>
                <Bays remaining={disabled ? 0 : slot.remaining} />
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
