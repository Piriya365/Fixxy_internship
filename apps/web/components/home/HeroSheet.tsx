"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { BAYS_PER_SLOT, SERVICES, type ServiceSlug } from "@fixxy/shared";
import { CarIcon, DoorIcon, LightsIcon, ServiceIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { useServiceCopy } from "@/lib/service-copy";
import { SERVICE_UI } from "@/lib/services-ui";
import { CAR_ANCHORS, CarPhoto, VIEW_H, VIEW_W, type CarPanel } from "./CarPhoto";
import { useServiceDialog } from "./ServiceDialog";

// The sheet is 1500 x 740 units: a 60-unit label band above and below the car photo. Marker positions come from
// the anchors on the car's parts (CarPhoto.tsx) and are expressed as percentages of the sheet.
interface Callout {
  slug: ServiceSlug;
  /** Where the leader line ends on the part. */
  ax: number;
  ay: number;
  /** The marker sits in the band above or below the car, outside the body, and the leader runs from it to the part. */
  band: "top" | "bottom";
  /** Which side of the marker the label sits on (desktop only). */
  side: "left" | "right";
}

const anchor = (slug: ServiceSlug) => ({ ax: (CAR_ANCHORS[slug].x / VIEW_W) * 100, ay: (CAR_ANCHORS[slug].y / VIEW_H) * 100 });

const CALLOUTS: Callout[] = [
  { slug: "brake", ...anchor("brake"), band: "bottom", side: "left" },
  { slug: "engine", ...anchor("engine"), band: "top", side: "left" },
  { slug: "tire", ...anchor("tire"), band: "bottom", side: "left" },
  { slug: "cooling", ...anchor("cooling"), band: "bottom", side: "right" },
  { slug: "battery", ...anchor("battery"), band: "top", side: "right" },
  { slug: "steering", ...anchor("steering"), band: "top", side: "right" },
];

/** Selecting one of these lifts the hood so the part can be seen. */
const UNDER_HOOD: readonly ServiceSlug[] = ["engine", "battery", "cooling"];

/** Marker rows, as a percentage of the sheet height. */
const MARKER_TOP = (30 / VIEW_H) * 100;
const MARKER_BOTTOM = (710 / VIEW_H) * 100;

/**
 * The hero: a photo of a car on drafting film with numbered service points, like a repair manual
 * plate. Hover or focus the legend and the matching point lights up; every point opens the service
 * sheet. Lights, Hood and Door are real toggles; the hood and the door are one at a time.
 */
export function HeroSheet() {
  const { open } = useServiceDialog();
  const t = useTranslations("home.sheet");
  const short = useTranslations("common.serviceShort");
  const copy = useServiceCopy();
  const [hovered, setHovered] = useState<ServiceSlug | null>(null);
  const [focused, setFocused] = useState<ServiceSlug | null>(null);
  /** The last point clicked: it stays lit (and keeps the hood up) until another one is used. */
  const [pinned, setPinned] = useState<ServiceSlug | null>(null);
  const [lightsOn, setLightsOn] = useState(false);
  /** The panel opened with the Hood / Door buttons (or by selecting an under-hood point). */
  const [panelHeld, setPanelHeld] = useState<CarPanel>("closed");
  const [blink, setBlink] = useState(false);
  const touched = useRef(false);

  // Hover and focus preview a point; a click keeps it selected.
  const active = hovered ?? focused ?? pinned;
  // Previewing an under-hood point lifts the hood, even over an open door.
  const panel: CarPanel = active !== null && UNDER_HOOD.includes(active) ? "hood" : panelHeld;
  const hoodOpen = panel === "hood";
  const doorOpen = panel === "door";
  const lights = lightsOn || blink;

  // Walkaround: the headlights blink once on first load, unless motion is reduced or the person got there first.
  useEffect(() => {
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const on = setTimeout(() => !touched.current && setBlink(true), 1400);
    const off = setTimeout(() => setBlink(false), 2900);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, []);

  const toggleLights = () => {
    touched.current = true;
    setBlink(false);
    setLightsOn(!lights);
  };

  /** Let go of an under-hood point, so it no longer forces the hood up. */
  const releaseHood = () => {
    setHovered(null);
    setFocused(null);
    setPinned((p) => (p && UNDER_HOOD.includes(p) ? null : p));
  };

  const toggleHood = () => {
    if (hoodOpen) {
      setPanelHeld("closed");
      releaseHood();
    } else {
      setPanelHeld("hood");
    }
  };

  const toggleDoor = () => {
    if (doorOpen) {
      setPanelHeld("closed");
    } else {
      releaseHood();
      setPanelHeld("door");
    }
  };

  const select = useCallback(
    (slug: ServiceSlug) => {
      setPinned(slug);
      if (UNDER_HOOD.includes(slug)) setPanelHeld("hood");
      open(slug);
    },
    [open],
  );

  const pointer = (slug: ServiceSlug) => ({
    onMouseEnter: () => setHovered(slug),
    onMouseLeave: () => setHovered(null),
  });

  return (
    <div>
      <figure className="on-film border-2 border-film-ink bg-film text-film-ink">
        <div className="bg-grid relative aspect-[1500/740] overflow-hidden">
          <CarPhoto lights={lights} panel={panel} highlight={active} />

          {CALLOUTS.map((c, i) => {
            const delay = 350 + i * 110;
            const top = c.band === "top";
            const my = top ? MARKER_TOP : MARKER_BOTTOM;
            const lineTop = top ? my : c.ay;
            const lineHeight = Math.abs(c.ay - my);
            const isActive = active === c.slug;
            const style = { "--draw-delay": `${delay}ms` } as CSSProperties;
            return (
              <div key={c.slug} aria-hidden className="contents">
                <span
                  className={cn("line-in absolute w-px", top ? "origin-top" : "origin-bottom", isActive ? "bg-orange-600" : "bg-film-ink")}
                  style={{ ...style, left: `${c.ax}%`, top: `${lineTop}%`, height: `${lineHeight}%` }}
                />
                {/* The end of the leader, on the part */}
                <span
                  className={cn("absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-film-ink", isActive ? "bg-orange-600" : "bg-film")}
                  style={{ left: `${c.ax}%`, top: `${c.ay}%` }}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => select(c.slug)}
                  {...pointer(c.slug)}
                  className={cn(
                    "absolute hidden -translate-y-1/2 whitespace-nowrap border-b border-film-ink pb-0.5 font-mono text-[0.6875rem] font-medium transition-colors md:block",
                    c.side === "left" ? "-translate-x-full" : "",
                    isActive ? "text-orange-600" : "text-film-ink",
                  )}
                  style={{ left: `calc(${c.ax}% ${c.side === "left" ? "-" : "+"} 1.25rem)`, top: `${my}%` }}
                >
                  {short(c.slug)}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => select(c.slug)}
                  {...pointer(c.slug)}
                  className={cn(
                    "marker-in absolute grid [--marker:0.625rem] size-5 sm:[--marker:0.75rem] md:[--marker:0.875rem] place-items-center rounded-full border-2 border-film-ink font-mono text-[0.625rem] font-bold transition-transform sm:size-6 sm:text-xs md:size-7",
                    isActive ? "scale-125 bg-film-ink text-accent-hover" : "bg-orange-500 text-film-ink",
                  )}
                  style={{ ...style, left: `${c.ax}%`, top: `${my}%`, margin: "calc(var(--marker, 0.625rem) * -1) 0 0 calc(var(--marker, 0.625rem) * -1)" }}
                >
                  {SERVICE_UI[c.slug].callout}
                </button>
              </div>
            );
          })}
        </div>

        <figcaption className="grid grid-cols-2 border-t-2 border-film-ink text-xs sm:grid-cols-[1.25fr_1fr_1fr_auto]">
          <div className="border-r border-film-ink px-3 py-2">
            <p className="text-film-muted">{t("vehicle")}</p>
            <p className="font-mono font-medium">{t("vehicleValue")}</p>
          </div>
          <div className="px-3 py-2 sm:border-r sm:border-film-ink">
            <p className="text-film-muted">{t("hours")}</p>
            <p className="font-mono font-medium">{t("hoursValue")}</p>
          </div>
          <div className="col-span-2 border-t border-film-ink px-3 py-2 sm:col-span-1 sm:border-r sm:border-t-0">
            <p className="text-film-muted">{t("capacity")}</p>
            <p className="font-mono font-medium">{t("capacityValue", { count: BAYS_PER_SLOT })}</p>
          </div>
          <div className="col-span-2 flex flex-wrap items-center gap-2 border-t border-film-ink px-3 py-2 sm:col-span-1 sm:border-t-0">
            <ToggleButton pressed={lights} onClick={toggleLights} icon={<LightsIcon size={16} />}>
              {t("lights")}
            </ToggleButton>
            <ToggleButton pressed={hoodOpen} onClick={toggleHood} icon={<CarIcon size={16} />}>
              {t("hood")}
            </ToggleButton>
            <ToggleButton pressed={doorOpen} onClick={toggleDoor} icon={<DoorIcon size={16} />}>
              {t("door")}
            </ToggleButton>
          </div>
        </figcaption>
      </figure>

      <ul className="mt-3 grid grid-cols-2 gap-px border border-ink-600 bg-ink-600 sm:grid-cols-3" aria-label={t("points")}>
        {SERVICES.map((s) => (
          <li key={s.slug} className="bg-ink-950">
            <button
              type="button"
              onClick={() => select(s.slug)}
              {...pointer(s.slug)}
              onFocus={() => setFocused(s.slug)}
              onBlur={() => setFocused(null)}
              aria-label={t("details", { title: copy(s.slug).title })}
              className={cn(
                "flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm transition-colors",
                active === s.slug ? "bg-ink-800 text-orange-300" : "text-steel-200",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full font-mono text-[0.6875rem] font-bold",
                  active === s.slug ? "bg-orange-500 text-on-accent" : "border border-steel-500 text-steel-300",
                )}
              >
                {SERVICE_UI[s.slug].callout}
              </span>
              {short(s.slug)}
              <ServiceIcon slug={s.slug} size={16} className="ml-auto shrink-0 opacity-70" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A real toggle button in the sheet's title block. `aria-pressed` carries the state for assistive tech. */
function ToggleButton({ pressed, onClick, icon, children }: { pressed: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 border border-film-ink px-2.5 font-mono text-xs font-medium transition-colors",
        pressed ? "bg-film-ink text-film" : "bg-transparent text-film-ink hover:bg-film-rule/60",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
