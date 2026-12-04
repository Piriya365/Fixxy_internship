"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Counts up to `value` once it scrolls into view. Adapted from Magic UI's NumberTicker (MIT, see
 * LICENSE-magicui.md) without the `motion` dependency: an ease-out tween on requestAnimationFrame.
 *
 * The final number is rendered on the server, so no-JS visitors, screen readers and reduced-motion
 * visitors always get the real value; the count plays once, when the number first comes into view.
 */
export function NumberTicker({
  value,
  from = 0,
  duration = 1200,
  delay = 0,
  className,
}: {
  value: number;
  from?: number;
  /** ms */
  duration?: number;
  /** ms */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const format = (n: number) => Math.round(n).toLocaleString("en-US");
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const play = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - t) ** 3;
        el.textContent = format(from + (value - from) * eased);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      el.textContent = format(from);
      frame = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      timer = setTimeout(play, delay);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [value, from, duration, delay]);

  return (
    <span ref={ref} className={cn("inline-block tabular-nums", className)}>
      {value.toLocaleString("en-US")}
    </span>
  );
}
