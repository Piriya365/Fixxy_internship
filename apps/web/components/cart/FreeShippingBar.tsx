import { FREE_SHIPPING_THRESHOLD } from "@fixxy/shared";
import { useTranslations } from "next-intl";
import { baht } from "@/lib/format";
import { freeShippingProgress, freeShippingRemaining } from "@/lib/cart";
import { cn } from "@/lib/cn";

/** A ruler that fills as the subtotal approaches the free-shipping threshold. */
export function FreeShippingBar({ subtotal, className }: { subtotal: number; className?: string }) {
  const t = useTranslations("cart.freeShipping");
  const remaining = freeShippingRemaining(subtotal);
  const progress = freeShippingProgress(subtotal);
  const reached = remaining === 0;
  return (
    <div className={className}>
      <p className="text-sm text-steel-200">
        {reached ? (
          <span className="text-stamp-green">{t("unlocked")}</span>
        ) : (
          t.rich("addMore", {
            amount: baht(remaining),
            accent: (chunks) => <span className="font-mono font-medium text-orange-300">{chunks}</span>,
          })
        )}
      </p>
      <div
        role="progressbar"
        aria-label={t("progressLabel")}
        aria-valuemin={0}
        aria-valuemax={FREE_SHIPPING_THRESHOLD}
        aria-valuenow={Math.min(subtotal, FREE_SHIPPING_THRESHOLD)}
        aria-valuetext={reached ? t("unlockedValue") : t("progressValue", { subtotal: baht(subtotal), threshold: baht(FREE_SHIPPING_THRESHOLD) })}
        className="mt-2"
      >
        <div className="h-2 bg-ink-700">
          <div
            className={cn("h-full transition-[width] duration-500 ease-out", reached ? "bg-stamp-green" : "bg-orange-500")}
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <div
          aria-hidden
          className="mt-1 h-1.5 border-x border-steel-500"
          style={{
            backgroundImage: "repeating-linear-gradient(to right, var(--color-steel-500) 0 1px, transparent 1px 10%)",
            backgroundSize: "100% 60%",
            backgroundRepeat: "no-repeat",
          }}
        />
        <div aria-hidden className="mt-0.5 flex justify-between font-mono text-xs text-steel-400">
          <span>฿0</span>
          <span>{baht(FREE_SHIPPING_THRESHOLD)}</span>
        </div>
      </div>
    </div>
  );
}
