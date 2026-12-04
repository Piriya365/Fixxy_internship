import { useTranslations } from "next-intl";
import type { ServiceSlug } from "@fixxy/shared";

/**
 * The hero car: a photo of the shop's grey coupe in three poses (closed, hood up, driver door open).
 * The poses are separate images aligned pixel for pixel (public/image/car), stacked and cross-faded,
 * so only the part that moves changes. The headlights are not in the photos: the glow and beams are
 * drawn on top, so they work in every pose (the pop-up pods are raised in all three).
 *
 * Purely presentational: HeroSheet owns the state. State is exposed as data attributes and the motion
 * lives in globals.css (`.car-photo`), so tests read attributes, not pixels.
 *
 * Coordinates are in a 1500 x 740 sheet: a 60-unit label band above and below a 1500 x 620 photo.
 * The car faces left; the photo's own pixels map 1:1 to sheet units (x, y + PHOTO_Y).
 */

export const VIEW_W = 1500;
export const VIEW_H = 740;
const PHOTO_Y = 60;
const PHOTO_H = 620;

/** Where each leader line lands on its part, in sheet units. HeroSheet places the numbered markers in the bands. */
export const CAR_ANCHORS: Record<ServiceSlug, { x: number; y: number }> = {
  brake: { x: 612, y: 535 }, // front wheel hub, the disc behind the spokes
  tire: { x: 1290, y: 600 }, // rear tyre
  engine: { x: 300, y: 405 }, // engine bay, seen with the hood up
  battery: { x: 470, y: 398 }, // right side of the bay
  cooling: { x: 190, y: 560 }, // radiator behind the front grille
  steering: { x: 775, y: 330 }, // dashboard, through the windscreen
};

export type CarPanel = "closed" | "hood" | "door";

export interface CarState {
  lights: boolean;
  /** Which panel is open. Only one at a time: there is no photo with both open. */
  panel: CarPanel;
  /** The service point being previewed or selected. */
  highlight: ServiceSlug | null;
}

const POSES = [
  { pose: "base", shownWhen: () => true },
  { pose: "hood", shownWhen: (p: CarPanel) => p === "hood" },
  { pose: "door", shownWhen: (p: CarPanel) => p === "door" },
] as const;

/** Lens centres of the two pop-up headlights, in sheet units. */
const LENSES = [
  { x: 117, y: 412, r: 40 }, // far side
  { x: 361, y: 420, r: 46 }, // near side
];

export function CarPhoto({ lights, panel, highlight }: CarState) {
  const t = useTranslations("home.sheet");
  return (
    <div
      role="img"
      aria-label={t("carAlt")}
      className="car-photo absolute inset-0"
      data-lights={lights}
      data-hood={panel === "hood" ? "open" : "closed"}
      data-door={panel === "door" ? "open" : "closed"}
      data-highlight={highlight ?? "none"}
    >
      {POSES.map(({ pose, shownWhen }) => (
        // Plain <img>: the files are already sized, and the Workers build serves next/image unresized.
        <img
          key={pose}
          src={`/image/car/car-${pose}-1500.webp`}
          srcSet={`/image/car/car-${pose}-900.webp 900w, /image/car/car-${pose}-1500.webp 1500w`}
          sizes="(min-width: 1024px) 720px, 100vw"
          alt=""
          width={1500}
          height={PHOTO_H}
          draggable={false}
          decoding="async"
          fetchPriority={pose === "base" ? "high" : "low"}
          data-pose={pose}
          data-shown={shownWhen(panel)}
          className="car-layer pointer-events-none absolute left-0 w-full select-none"
          style={{ top: `${(PHOTO_Y / VIEW_H) * 100}%`, height: `${(PHOTO_H / VIEW_H) * 100}%` }}
        />
      ))}

      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id="car-beam" x1="1" x2="0" y1="0" y2="0">
            <stop offset="0" stopColor="#f2b13c" stopOpacity="0.75" />
            <stop offset="1" stopColor="#f2b13c" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="car-glow">
            <stop offset="0" stopColor="#fffbe8" stopOpacity="1" />
            <stop offset="0.3" stopColor="#fff3c4" stopOpacity="0.95" />
            <stop offset="0.6" stopColor="#f2b13c" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f2b13c" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Headlights: beams forward (to the left), then the lens glow on top. */}
        <g className="car-light" data-part="headlights" data-on={lights}>
          <path d="M 350 404 L 0 330 L 0 560 L 350 436 Z" fill="url(#car-beam)" />
          <path d="M 108 400 L 0 372 L 0 470 L 108 426 Z" fill="url(#car-beam)" opacity={0.7} />
          {LENSES.map((l) => (
            <circle key={l.x} cx={l.x} cy={l.y} r={l.r} fill="url(#car-glow)" />
          ))}
        </g>

        {/* Service points: a ring that pulses on the part being previewed. */}
        {(Object.keys(CAR_ANCHORS) as ServiceSlug[]).map((slug) => {
          const { x, y } = CAR_ANCHORS[slug];
          const on = highlight === slug;
          return (
            <g key={slug} data-part={slug} data-hl={on} className="car-ring">
              <circle cx={x} cy={y} r={30} className="car-ring-pulse" />
              <circle cx={x} cy={y} r={22} className="car-ring-core" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
