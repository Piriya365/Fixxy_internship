"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { AdminStats } from "@fixxy/shared";
import { INTL_LOCALE } from "@/i18n/routing";
import { baht, formatShortDay } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Round a maximum up to 1, 2 or 5 times a power of ten so the axis ends on a clean number. */
export function niceMax(value: number): number {
  if (value <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

const W = 720;
const H = 280;
const PAD = { top: 16, right: 12, bottom: 34, left: 56 };

/**
 * 14-day revenue as hand-built SVG bars. Each bar is focusable and labelled, the gridlines are the
 * scale, and the readout above the chart follows hover and keyboard focus.
 */
export function RevenueChart({ data }: { data: AdminStats["revenueByDay"] }) {
  const t = useTranslations("admin.chart");
  const locale = useLocale();
  // Axis numbers in the reader's locale: "2.5k" / "2.5K".
  const axis = useMemo(() => new Intl.NumberFormat(INTL_LOCALE[locale], { notation: "compact" }), [locale]);
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.revenue)));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = data.length ? plotW / data.length : plotW;
  const barW = Math.min(36, slot * 0.62);
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const orders = data.reduce((s, d) => s + d.orders, 0);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const shown = active !== null ? data[active] : null;

  return (
    <figure>
      <figcaption className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div>
          <p className="text-sm text-steel-400">{t("caption", { days: data.length })}</p>
          <p className="font-mono text-3xl font-medium text-steel-100">{baht(total)}</p>
        </div>
        <p className="min-h-10 font-mono text-sm text-steel-300" aria-live="polite">
          {shown ? (
            t.rich("readout", {
              day: formatShortDay(shown.date, locale),
              amount: baht(shown.revenue),
              count: shown.orders,
              hl: (chunks) => <span className="text-orange-300">{chunks}</span>,
            })
          ) : (
            t("periodOrders", { count: orders })
          )}
        </p>
      </figcaption>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="group" aria-label={t("barsLabel")}>
        {ticks.map((tick) => {
          const y = PAD.top + plotH * (1 - tick);
          return (
            <g key={tick}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--color-ink-600)" strokeWidth={1} strokeDasharray={tick === 0 ? undefined : "3 4"} />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="fill-steel-400 font-mono" fontSize={11}>
                {axis.format(max * tick)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const h = (d.revenue / max) * plotH;
          const x = PAD.left + slot * i + (slot - barW) / 2;
          const y = PAD.top + plotH - h;
          const isActive = active === i;
          const label = t("barLabel", { day: formatShortDay(d.date, locale), amount: baht(d.revenue), count: d.orders });
          const day = Number(d.date.slice(8, 10));
          return (
            <g
              key={d.date}
              role="img"
              aria-label={label}
              tabIndex={0}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="outline-none [&:focus-visible_.bar-frame]:stroke-orange-300"
            >
              <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={plotH} fill="transparent" />
              {d.revenue > 0 ? (
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(h, 2)}
                  className={cn("transition-colors", isActive ? "fill-accent-hover" : "fill-orange-500")}
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "center bottom",
                    animation: `grow-up 600ms cubic-bezier(0.2,0.8,0.2,1) ${i * 35}ms both`,
                  }}
                />
              ) : (
                <rect x={x} y={PAD.top + plotH - 2} width={barW} height={2} className="fill-ink-600" />
              )}
              <rect x={PAD.left + slot * i + 1} y={PAD.top} width={slot - 2} height={plotH} fill="none" strokeWidth={2} className="bar-frame stroke-transparent" />
              <text
                x={x + barW / 2}
                y={H - 12}
                textAnchor="middle"
                fontSize={11}
                className={cn("font-mono", isActive ? "fill-steel-100" : "fill-steel-400")}
              >
                {day === 1 || i === 0 ? formatShortDay(d.date, locale) : day}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
