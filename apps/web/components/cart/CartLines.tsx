"use client";

import { useTranslations } from "next-intl";
import { ProductImage } from "@/components/shop/ProductImage";
import { Quantity } from "@/components/ui/Quantity";
import { TrashIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { useCart } from "@/lib/cart-context";
import { baht, partNumber } from "@/lib/format";
import { useToast } from "@/lib/toast-context";

/** The editable list of cart lines, shared by the drawer and the checkout page. */
export function CartLines({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("cart.lines");
  const { lines, setQty, remove } = useCart();
  const { toast } = useToast();

  return (
    <ul className="divide-y divide-ink-700">
      {lines.map((line) => (
        <li key={line.productId} className="flex gap-3 py-4">
          <Link href={`/shop/${line.productId}`} onClick={onNavigate} className="block w-20 shrink-0" tabIndex={-1} aria-hidden>
            <ProductImage src={line.imageUrl} alt="" sizes="80px" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <Link
              href={`/shop/${line.productId}`}
              onClick={onNavigate}
              className="truncate font-display text-base font-semibold text-steel-100 transition-colors hover:text-orange-300"
            >
              {line.name}
            </Link>
            <p className="text-sm text-steel-400">
              {line.brand} <span className="ml-1 font-mono text-xs text-steel-500">{partNumber(line.productId)}</span>
            </p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-3">
              <Quantity
                value={line.quantity}
                max={Math.max(1, Math.min(line.stock, 100))}
                onChange={(n) => setQty(line.productId, n)}
                label={t("quantityFor", { name: line.name })}
              />
              <span className="font-mono text-base font-medium text-steel-100">{baht(line.price * line.quantity)}</span>
            </div>
            {line.stock <= 0 ? (
              <p className="mt-1 text-[0.8125rem] text-stamp-red">{t("outOfStock")}</p>
            ) : line.quantity >= line.stock && (
              <p className="mt-1 text-[0.8125rem] text-stamp-amber">{t("allInStock")}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              remove(line.productId);
              toast(t("removed", { name: line.name }), "info");
            }}
            aria-label={t("remove", { name: line.name })}
            className="self-start p-1.5 text-steel-500 transition-colors hover:text-stamp-red"
          >
            <TrashIcon width={18} height={18} />
          </button>
        </li>
      ))}
    </ul>
  );
}
