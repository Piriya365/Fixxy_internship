"use client";

import { useId, useState } from "react";
import type { Order } from "@fixxy/shared";
import { Stamp } from "@/components/ui/Stamp";
import { baht, formatDateTime } from "@/lib/format";
import { ORDER_LABEL, ORDER_TONE, PAYMENT_LABEL } from "@/lib/status";
import { cn } from "@/lib/cn";
import { OrderTimeline } from "./StatusTimeline";

export function OrderCard({ order, defaultOpen = false }: { order: Order; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <li className="border border-ink-600 bg-ink-900">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left transition-colors hover:bg-ink-800 sm:grid-cols-[1fr_auto_auto]"
      >
        <span>
          <span className="block font-mono text-base font-medium text-steel-100">{order.code}</span>
          <span className="block text-sm text-steel-400">
            {formatDateTime(order.createdAt)}, {order.items.length} {order.items.length === 1 ? "item" : "items"}
          </span>
        </span>
        <span className="justify-self-end font-mono text-lg font-medium text-steel-100 sm:order-none">{baht(order.total)}</span>
        <span className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
          <Stamp tone={ORDER_TONE[order.status]}>{ORDER_LABEL[order.status]}</Stamp>
          <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden className={cn("text-steel-400 transition-transform", open && "rotate-180")}>
            <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </span>
      </button>

      <div id={panelId} hidden={!open} className="space-y-6 border-t border-ink-600 p-4">
        <OrderTimeline order={order} />

        <div className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <table className="w-full text-sm">
            <caption className="sr-only">Items in order {order.code}</caption>
            <thead>
              <tr className="border-b border-ink-600 text-left text-steel-400">
                <th scope="col" className="pb-2 font-normal">
                  Item
                </th>
                <th scope="col" className="pb-2 text-right font-normal">
                  Qty
                </th>
                <th scope="col" className="pb-2 text-right font-normal">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-700">
              {order.items.map((item) => (
                <tr key={item.productId}>
                  <td className="py-2 pr-3 text-steel-100">
                    {item.name}
                    <span className="block text-xs text-steel-400">{item.brand}</span>
                  </td>
                  <td className="py-2 text-right font-mono">{item.quantity}</td>
                  <td className="py-2 text-right font-mono">{baht(item.price * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-ink-600 font-mono">
              <tr>
                <th scope="row" colSpan={2} className="pt-2 text-right font-sans font-normal text-steel-400">
                  Shipping
                </th>
                <td className="pt-2 text-right">{order.shippingFee === 0 ? "Free" : baht(order.shippingFee)}</td>
              </tr>
              <tr className="text-base text-orange-300">
                <th scope="row" colSpan={2} className="text-right font-sans font-semibold text-steel-100">
                  Total
                </th>
                <td className="text-right">{baht(order.total)}</td>
              </tr>
            </tfoot>
          </table>

          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-steel-400">Ship to</dt>
              <dd className="text-steel-100">{order.shippingName}</dd>
              <dd className="whitespace-pre-line text-steel-300">{order.shippingAddress}</dd>
              <dd className="font-mono text-steel-300">{order.shippingPhone}</dd>
            </div>
            <div>
              <dt className="text-steel-400">Payment</dt>
              <dd className="text-steel-100">{PAYMENT_LABEL[order.paymentMethod]}</dd>
            </div>
          </dl>
        </div>
      </div>
    </li>
  );
}
