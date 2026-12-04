import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * An endless horizontal strip. Adapted from Magic UI's Marquee (MIT, see LICENSE-magicui.md).
 * The content is repeated so the loop has no gap; only the first copy is exposed to assistive tech.
 * Pauses on hover and keyboard focus, and stands still under reduced motion (globals.css).
 */
export function Marquee({
  children,
  label,
  repeat = 3,
  reverse = false,
  className,
}: {
  children: ReactNode;
  /** Accessible name of the strip. */
  label: string;
  repeat?: number;
  reverse?: boolean;
  className?: string;
}) {
  return (
    <div role="region" aria-label={label} className={cn("marquee group flex overflow-hidden [--gap:2.5rem]", className)}>
      {Array.from({ length: repeat }, (_, i) => (
        <div
          key={i}
          aria-hidden={i > 0 || undefined}
          data-reverse={reverse || undefined}
          className="marquee-track flex shrink-0 items-center gap-(--gap) pr-(--gap)"
        >
          {children}
        </div>
      ))}
    </div>
  );
}
