import { FREE_SHIPPING_THRESHOLD, SERVICES } from "@fixxy/shared";
import { Marquee } from "@/components/ui/magic/Marquee";
import { baht } from "@/lib/format";

/** A slow tape of what the shop does, run under the hero like a label strip on a drawing. */
export function ServiceStrip() {
  const items = [...SERVICES.map((s) => s.title), `Parts ship free over ${baht(FREE_SHIPPING_THRESHOLD)}`, "Book online, by the hour"];
  return (
    <Marquee label="Services" className="border-b border-ink-700 bg-ink-900 py-3 [--marquee-duration:60s]">
      {items.map((item) => (
        <span key={item} className="flex items-center gap-(--gap) whitespace-nowrap font-mono text-sm uppercase tracking-wider text-steel-300">
          {item}
          <span aria-hidden className="size-1.5 rotate-45 bg-orange-500" />
        </span>
      ))}
    </Marquee>
  );
}
