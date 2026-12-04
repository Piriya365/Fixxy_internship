import { getTranslations } from "next-intl/server";
import { FREE_SHIPPING_THRESHOLD, SERVICES } from "@fixxy/shared";
import { Marquee } from "@/components/ui/magic/Marquee";
import { baht } from "@/lib/format";
import { getServiceCopy } from "@/lib/service-copy.server";

/** A slow tape of what the shop does, run under the hero like a label strip on a drawing. */
export async function ServiceStrip() {
  const t = await getTranslations("home.strip");
  const copy = await getServiceCopy();
  const items = [
    ...SERVICES.map((s) => copy(s.slug).title),
    t("freeShipping", { amount: baht(FREE_SHIPPING_THRESHOLD) }),
    t("bookOnline"),
  ];
  return (
    <Marquee label={t("label")} className="border-b border-ink-700 bg-ink-900 py-3 [--marquee-duration:60s]">
      {items.map((item) => (
        <span key={item} className="flex items-center gap-(--gap) whitespace-nowrap font-mono text-sm uppercase tracking-wider text-steel-300">
          {item}
          <span aria-hidden className="size-1.5 rotate-45 bg-orange-500" />
        </span>
      ))}
    </Marquee>
  );
}
