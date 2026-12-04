"use client";

import { useTranslations } from "next-intl";
import { SERVICES, type AdminStats, type ServiceSlug } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Layout";
import { Stamp } from "@/components/ui/Stamp";
import { StockBadge } from "@/components/shop/StockBadge";
import { baht } from "@/lib/format";
import { useServiceCopy } from "@/lib/service-copy";
import { APPOINTMENT_TONE } from "@/lib/status";
import { RevenueChart } from "./RevenueChart";
import { CalendarIcon, GaugeIcon, PackageIcon, UserIcon } from "@/components/ui/icons";

function Kpi({ label, value, sub, icon }: { label: string; value: string; sub?: React.ReactNode; icon: React.ReactNode }) {
  return (
    <div className="px-5 py-4">
      <dt className="flex items-center gap-2 text-sm text-steel-400">
        <span aria-hidden className="text-orange-300">
          {icon}
        </span>
        {label}
      </dt>
      <dd className="mt-1 font-mono text-3xl font-medium text-steel-100">{value}</dd>
      {sub && <dd className="mt-1 text-sm">{sub}</dd>}
    </div>
  );
}

/** KPI strip, revenue chart, today's schedule and low stock. */
export function Overview({ stats, onRestock }: { stats: AdminStats; onRestock: (productId: string) => void }) {
  const t = useTranslations("admin.overview");
  const tStatus = useTranslations("status");
  const copy = useServiceCopy();
  // Old bookings can carry a slug that is no longer a service: show it as written.
  const serviceTitle = (slug: string) => (SERVICES.some((s) => s.slug === slug) ? copy(slug as ServiceSlug).title : slug);

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 divide-x divide-y divide-ink-600 border border-ink-600 bg-ink-900 lg:grid-cols-4 lg:divide-y-0 [&>div:nth-child(2n+1)]:border-l-0">
        <Kpi icon={<GaugeIcon size={18} />} label={t("revenue")} value={baht(stats.revenueTotal)} sub={<span className="text-steel-400">{t("revenueNote")}</span>} />
        <Kpi
          icon={<PackageIcon size={18} />}
          label={t("orders")}
          value={String(stats.ordersTotal)}
          sub={stats.ordersPending > 0 ? <Stamp tone="amber">{t("pending", { count: stats.ordersPending })}</Stamp> : <span className="text-steel-400">{t("nonePending")}</span>}
        />
        <Kpi
          icon={<CalendarIcon size={18} />}
          label={t("bookingsToday")}
          value={String(stats.appointmentsToday)}
          sub={stats.appointmentsPending > 0 ? <Stamp tone="amber">{t("toConfirm", { count: stats.appointmentsPending })}</Stamp> : <span className="text-steel-400">{t("noneToConfirm")}</span>}
        />
        <Kpi icon={<UserIcon size={18} />} label={t("customers")} value={String(stats.customersTotal)} />
      </dl>

      <section aria-label={t("revenue")} className="border border-ink-600 bg-ink-900 p-5">
        <RevenueChart data={stats.revenueByDay} />
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-labelledby="today-title">
          <h2 id="today-title" className="flex items-baseline justify-between border-b-2 border-orange-500 pb-2 font-display text-xl font-bold">
            {t("today")}
            <span className="font-mono text-sm font-normal text-steel-400">{t("bookingCount", { count: stats.todaySchedule.length })}</span>
          </h2>
          {stats.todaySchedule.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon={<CalendarIcon size={26} />} title={t("nothingToday")}>{t("nothingTodayBody")}</EmptyState>
            </div>
          ) : (
            <ul className="divide-y divide-ink-700">
              {stats.todaySchedule.map((a) => (
                <li key={a.id} className="grid grid-cols-[4rem_1fr_auto] items-center gap-x-4 py-3">
                  <span className="font-mono text-lg font-medium text-orange-300">{a.timeSlot}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-steel-100">{serviceTitle(a.serviceSlug)}</span>
                    <span className="block truncate text-sm text-steel-400">
                      {a.customerName}, {a.vehicle}
                    </span>
                  </span>
                  <Stamp tone={APPOINTMENT_TONE[a.status]}>{tStatus(`appointment.${a.status}`)}</Stamp>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="low-title">
          <h2 id="low-title" className="flex items-baseline justify-between border-b-2 border-stamp-amber pb-2 font-display text-xl font-bold">
            {t("lowStock")}
            <span className="font-mono text-sm font-normal text-steel-400">{t("productCount", { count: stats.lowStockProducts.length })}</span>
          </h2>
          {stats.lowStockProducts.length === 0 ? (
            <p className="mt-4 text-steel-300">{t("allStocked")}</p>
          ) : (
            <ul className="divide-y divide-ink-700">
              {stats.lowStockProducts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-steel-100">{p.name}</span>
                    <StockBadge stock={p.stock} />
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => onRestock(p.id)} aria-label={t("restockLabel", { name: p.name })}>
                    {t("restock")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
