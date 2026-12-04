"use client";

import { useTranslations } from "next-intl";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";

/** − / count / + control. Clamps to [min, max]. */
export function Quantity({
  value,
  onChange,
  min = 1,
  max,
  label,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max: number;
  label: string;
}) {
  const t = useTranslations("common.ui");
  const clamp = (n: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? Math.floor(n) : min));
  return (
    <div role="group" aria-label={label} className="inline-flex h-9 items-stretch border border-ink-600">
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        aria-label={t("decreaseQuantity")}
        className="grid w-9 place-items-center text-steel-300 transition-colors hover:text-orange-300 disabled:text-steel-500 disabled:hover:text-steel-500"
      >
        <MinusIcon width={14} height={14} />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        aria-label={t("quantity")}
        onChange={(e) => onChange(clamp(e.target.valueAsNumber))}
        className="w-10 border-x border-ink-600 bg-transparent text-center font-mono text-sm text-steel-100 focus-visible:outline-offset-[-2px]"
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        aria-label={t("increaseQuantity")}
        className="grid w-9 place-items-center text-steel-300 transition-colors hover:text-orange-300 disabled:text-steel-500 disabled:hover:text-steel-500"
      >
        <PlusIcon width={14} height={14} />
      </button>
    </div>
  );
}
