"use client";

import type { DateCell } from "@/lib/booking";
import { cn } from "@/lib/cn";

/**
 * Thirty days on a ruler. Each day is a radio (arrow keys move between open days); Sundays are
 * hatched and disabled because the workshop is closed.
 */
export function DateStrip({
  cells,
  value,
  onChange,
}: {
  cells: DateCell[];
  value: string | null;
  onChange: (date: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Date" className="-mx-1 flex snap-x gap-1 overflow-x-auto px-1 pb-3">
      {cells.map((cell) => {
        const selected = value === cell.date;
        return (
          <label
            key={cell.date}
            className={cn("group relative shrink-0 snap-start", cell.closed ? "cursor-not-allowed" : "cursor-pointer")}
          >
            <span aria-hidden className="block h-5 font-mono text-xs text-steel-400">
              {cell.startsMonth ? cell.month : ""}
            </span>
            <input
              type="radio"
              name="booking-date"
              value={cell.date}
              checked={selected}
              disabled={cell.closed}
              onChange={() => onChange(cell.date)}
              className="peer sr-only"
              aria-label={`${cell.weekday} ${cell.day} ${cell.month}${cell.isToday ? ", today" : ""}${cell.closed ? ", closed" : ""}`}
            />
            <span
              className={cn(
                "flex h-[4.5rem] w-14 flex-col items-center justify-center border transition-colors",
                "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orange-400",
                cell.closed && "bg-hatch border-ink-700 text-steel-500",
                !cell.closed && !selected && "border-ink-600 bg-ink-900 text-steel-200 group-hover:border-orange-400",
                selected && "border-orange-500 bg-orange-500 text-on-accent",
              )}
            >
              <span className="font-mono text-xs">{cell.weekday}</span>
              <span className="font-display text-2xl font-bold leading-none">{cell.day}</span>
              <span className="mt-0.5 font-mono text-[0.625rem] leading-none">{cell.closed ? "closed" : cell.isToday ? "today" : " "}</span>
            </span>
            <span aria-hidden className={cn("mx-auto mt-1 block w-px", selected ? "h-2 bg-orange-500" : "h-1.5 bg-steel-500")} />
          </label>
        );
      })}
    </div>
  );
}
