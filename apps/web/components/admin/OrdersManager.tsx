"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { ORDER_STATUSES, type Order, type OrderStatus } from "@fixxy/shared";
import { OrderTimeline } from "@/components/account/StatusTimeline";
import { Button } from "@/components/ui/Button";
import { inlineControlClasses } from "@/components/ui/Field";
import { EmptyState, Notice } from "@/components/ui/Layout";
import { Stamp } from "@/components/ui/Stamp";
import { api } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/cn";
import { baht, formatDateTime } from "@/lib/format";
import { ORDER_TONE, nextOrderStatuses } from "@/lib/status";
import { useToast } from "@/lib/toast-context";
import { StatusUpdateForm } from "./StatusUpdateForm";
import { PackageIcon } from "@/components/ui/icons";

function OrderRow({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const t = useTranslations("admin.orders");
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <li className="border border-ink-600 bg-ink-900">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-ink-800 md:grid-cols-[9rem_minmax(0,1fr)_7rem_8rem]"
      >
        <span className="font-mono text-base font-medium text-steel-100">{order.code}</span>
        <span className="order-3 col-span-2 min-w-0 truncate text-sm text-steel-300 md:order-none md:col-span-1">
          {order.shippingName} <span className="text-steel-500">{order.customerEmail}</span>
        </span>
        <span className="justify-self-end font-mono text-base text-steel-100 md:justify-self-start">{baht(order.total)}</span>
        <span className="justify-self-end md:justify-self-start">
          <Stamp tone={ORDER_TONE[order.status]}>{tStatus(`order.${order.status}`)}</Stamp>
        </span>
      </button>
      <div id={panelId} hidden={!open} className="space-y-6 border-t border-ink-600 p-4">
        <p className="font-mono text-sm text-steel-400">{t("placed", { date: formatDateTime(order.createdAt, locale) })}</p>
        <OrderTimeline order={order} />
        <div className="grid gap-6 md:grid-cols-2">
          <ul className="divide-y divide-ink-700 border-y border-ink-700 text-sm">
            {order.items.map((i) => (
              <li key={i.productId} className="flex justify-between gap-4 py-2">
                <span className="text-steel-100">
                  {i.name} <span className="font-mono text-steel-400">x{i.quantity}</span>
                </span>
                <span className="font-mono">{baht(i.price * i.quantity)}</span>
              </li>
            ))}
            <li className="flex justify-between py-2 font-mono text-steel-300">
              <span className="font-sans">{t("shipping")}</span>
              <span>{order.shippingFee === 0 ? t("free") : baht(order.shippingFee)}</span>
            </li>
            <li className="flex justify-between py-2 font-mono text-orange-300">
              <span className="font-sans font-semibold text-steel-100">{t("total")}</span>
              <span>{baht(order.total)}</span>
            </li>
          </ul>
          <dl className="space-y-1 text-sm">
            <dt className="text-steel-400">{t("shipTo")}</dt>
            <dd className="text-steel-100">{order.shippingName}</dd>
            <dd className="whitespace-pre-line text-steel-300">{order.shippingAddress}</dd>
            <dd className="font-mono text-steel-300">{order.shippingPhone}</dd>
            <dt className="pt-2 text-steel-400">{t("payment")}</dt>
            <dd className="text-steel-100">{tStatus(`payment.${order.paymentMethod}`)}</dd>
          </dl>
        </div>
        <StatusUpdateForm<OrderStatus>
          key={order.status}
          idPrefix={`order-${order.id}`}
          allowed={nextOrderStatuses(order.status)}
          label={(s) => tStatus(`order.${s}`)}
          onSubmit={async (status, note) => {
            const updated = await api.orders.setStatus(order.id, status, note || undefined);
            onChange(updated);
            toast(t("updated", { code: updated.code, status: tStatus(`order.${updated.status}`).toLocaleLowerCase(locale) }), "success");
          }}
        />
      </div>
    </li>
  );
}

export function OrdersManager() {
  const t = useTranslations("admin.orders");
  const tc = useTranslations("admin.common");
  const tStatus = useTranslations("status");
  const errorText = useErrorMessage();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrderStatus | "all">("all");

  const load = useCallback(async () => {
    setError(null);
    try {
      setOrders(await api.orders.list());
    } catch (e) {
      setError(errorText(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => (orders ?? []).filter((o) => filter === "all" || o.status === filter), [orders, filter]);

  if (error)
    return (
      <Notice tone="error" title={t("loadError")}>
        <p>{error}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void load()}>
          {tc("tryAgain")}
        </Button>
      </Notice>
    );
  if (!orders) return <div className="h-40 animate-pulse bg-ink-800" aria-busy="true" aria-label={t("loading")} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-sm text-steel-400">{t("count", { count: visible.length })}</p>
        <div className="flex items-center gap-2">
          <label htmlFor="order-filter" className="text-sm text-steel-400">
            {tc("show")}
          </label>
          <select id="order-filter" value={filter} onChange={(e) => setFilter(e.target.value as OrderStatus | "all")} className={cn(inlineControlClasses(), "w-40")}>
            <option value="all">{tc("allStatuses")}</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tStatus(`order.${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={<PackageIcon size={26} />} title={t("emptyTitle")}>{filter === "all" ? t("emptyAll") : t("emptyFiltered")}</EmptyState>
      ) : (
        <ul className="space-y-2">
          {visible.map((o) => (
            <OrderRow key={o.id} order={o} onChange={(u) => setOrders((list) => list?.map((x) => (x.id === u.id ? u : x)) ?? null)} />
          ))}
        </ul>
      )}
    </div>
  );
}
