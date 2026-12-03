import { useId } from "react";
import type { ServiceSlug } from "@fixxy/shared";

/**
 * The hero car: an original late-90s sports coupe (low wedge nose, pop-up headlights, long hood,
 * fastback) drawn in the spec-sheet line style. Nothing here traces a real model or carries a badge.
 *
 * It is purely presentational. HeroSheet owns the state and passes it in; every moving part is a group
 * with a data attribute, and the motion lives in globals.css (`.car-*`). That keeps the drawing
 * server-renderable and the toggles testable: tests read the data attributes, not pixels.
 *
 * Coordinates are in a 1004 x 470 viewBox, the car faces right, the ground is y = 392.
 * Hinges (what the CSS rotates around), in user units:
 *   hood        (527, 238)   at the base of the windscreen; the top line is one curve with the fixed nose
 *   pods        hinge at the rear edge of each pod, sitting in the nose surface (see <Pod>)
 *   wheels      their own centres (the wheel groups are translated there, rotation origin is 0 0)
 * Wheels sit in real arches: arch radius 62, tyre radius 52, so there is a 10-unit gap all round.
 */

/** Where each leader line lands on its part, in drawing units. HeroSheet places the numbered markers outside the body. */
export const CAR_ANCHORS: Record<ServiceSlug, { x: number; y: number }> = {
  brake: { x: 703, y: 357 },
  engine: { x: 578, y: 320 },
  tire: { x: 222, y: 378 },
  cooling: { x: 833, y: 330 },
  battery: { x: 779, y: 304 },
  steering: { x: 430, y: 200 },
};

export const VIEW_W = 1004;
export const VIEW_H = 470;

export interface CarState {
  lights: boolean;
  hoodOpen: boolean;
  /** The service point being previewed or selected. */
  highlight: ServiceSlug | null;
}

/** Body outline from the nose onwards (the hood top line belongs to the hood group). Real arches: radius 62 round each wheel. */
const OUTLINE =
  "C 790 274 830 284 856 296 Q 872 303 874 320 L 874 344 Q 874 357 860 359 L 846 360 L 748.7 360 A 62 62 0 1 0 631.3 360 L 298.7 360 A 62 62 0 1 0 181.3 360 L 110 360 Q 96 358 95 340 L 93 274 Q 93 260 106 257 L 150 251 C 215 241 250 150 310 146 C 335 144 365 146 385 150 L 525 236";

const LINE = "fill-none stroke-film-ink";
const FILM = "fill-film stroke-film-ink";

/** A wheel: dark tyre, drilled brake disc seen between the spokes, five-spoke rim. */
function Wheel({ cx, cy, part, steer = false }: { cx: number; cy: number; part: string; steer?: boolean }) {
  const spokes = [0, 72, 144, 216, 288];
  const holes = [0, 60, 120, 180, 240, 300];
  return (
    <g transform={`translate(${cx} ${cy}) scale(0.93)`} data-part={part}>
      <g className={steer ? "car-wheel-turn" : undefined}>
        <circle r={56} className="fill-film-ink stroke-film-ink" />
        <circle r={47} className="fill-none stroke-film-muted" strokeWidth={1} />
        <circle r={41} className="fill-[#2b2f32] stroke-film-rule" strokeWidth={1.2} />
        {/* Brake disc: lights up when Brakes is selected. */}
        <g data-part={`${part}-disc`} className="car-disc">
          <circle r={31} className="car-disc-face fill-film-rule stroke-film" strokeWidth={1.2} />
          {holes.map((a) => (
            <circle key={a} r={2} cx={22 * Math.cos((a * Math.PI) / 180)} cy={22 * Math.sin((a * Math.PI) / 180)} className="fill-[#2b2f32]" />
          ))}
          <circle r={31} className="car-disc-glow" />
        </g>
        {/* Caliper: fixed, it does not spin with the wheel. */}
        <path d="M 14 -34 A 36 36 0 0 1 34 -14 L 27 -11 A 29 29 0 0 0 11 -27 Z" className="fill-stamp-red stroke-film-ink" strokeWidth={1} />
        <g className="car-spin">
          {spokes.map((a) => (
            <path key={a} d="M 0 -9 L 0 -38" transform={`rotate(${a})`} className="stroke-film" strokeWidth={7} strokeLinecap="round" />
          ))}
          <circle r={40} className="fill-none stroke-film" strokeWidth={2} />
          <circle r={10} className="fill-film stroke-film-ink" strokeWidth={1.2} />
          <circle r={3} className="fill-film-ink" />
        </g>
      </g>
    </g>
  );
}

/**
 * One pop-up headlight pod, drawn in its open pose and tilted to lie along the nose surface (`tilt`).
 * The CSS folds it down into the nose (rotate 90deg about the hinge) when closed; the body fill sits on top of it.
 */
function Pod({ x, y, open, far = false, part }: { x: number; y: number; open: boolean; far?: boolean; part: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(14)`}>
      <g className="car-pod" data-part={part} data-open={open}>
        <path
          d="M 0 0 L 40 0 L 40 -17 Q 40 -24 33 -24 L 7 -24 Q 0 -24 0 -17 Z"
          className={far ? "fill-film stroke-film-muted" : FILM}
          strokeWidth={far ? 1 : 1.5}
        />
        <circle cx={22} cy={-11} r={8} className={`fill-none ${far ? "stroke-film-muted" : "stroke-film-ink"}`} strokeWidth={1} />
        <path d="M 40 -17 Q 49 -9 40 -1" className="car-lens fill-film-rule stroke-film-ink" strokeWidth={1.2} />
      </g>
    </g>
  );
}

export function CarDrawing({ lights, hoodOpen, highlight }: CarState) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const beamId = `beam${uid}`;
  const glowId = `glow${uid}`;
  const hl = (slug: ServiceSlug) => highlight === slug;
  const bayHl = highlight === "engine" || highlight === "battery" || highlight === "cooling";

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="Side view of a sports coupe with pop-up headlights, drawn as a service sheet"
      className="car-svg absolute inset-0 size-full"
      data-lights={lights}
      data-hood={hoodOpen ? "open" : "closed"}
      data-highlight={highlight ?? "none"}
    >
      <defs>
        <linearGradient id={beamId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#f2b13c" stopOpacity="0.7" />
          <stop offset="1" stopColor="#f2b13c" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={glowId}>
          <stop offset="0" stopColor="#fff3c4" stopOpacity="1" />
          <stop offset="0.35" stopColor="#f2b13c" stopOpacity="0.7" />
          <stop offset="1" stopColor="#f2b13c" stopOpacity="0" />
        </radialGradient>
        <pattern id={`hatch${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" className="stroke-film-rule" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Ground and axle centre lines */}
      <path d="M 40 392 L 964 392" className="stroke-film-rule" strokeWidth={1.2} />
      <path d="M 240 300 L 240 402 M 690 300 L 690 402" className="stroke-film-rule" strokeWidth={1} strokeDasharray="10 3 2 3" />

      {/* Pop-up headlights sit in the nose surface. They are drawn first so the body fill hides them when folded. */}
      <Pod x={784} y={269} open={lights} far part="headlight-far" />
      <Pod x={772} y={271} open={lights} part="headlight-near" />

      {/* Body: fill (it hides the folded pods), then the outline. The hood top line is the hood's own stroke,
          so a lifted hood leaves no line behind. */}
      <path d={`M 525 236 C 600 243 680 255 742 266 ${OUTLINE} Z`} className="fill-film stroke-none" />
      <path d={`M 742 266 ${OUTLINE}`} className={LINE} strokeWidth={1.5} strokeLinejoin="round" />

      {/* Greenhouse follows the roofline; belt, door, sill and character lines */}
      <path d="M 516 230 L 388 158 L 318 154 C 296 170 276 196 264 224 Z" className="stroke-film-ink" strokeWidth={1.2} fill="rgb(22 24 26 / 0.08)" />
      <path d="M 330 222 L 336 186 Q 338 174 350 174 Q 362 174 364 186 L 368 222" className="fill-film-rule stroke-film-ink" strokeWidth={1} />
      <path d="M 264 224 L 516 232 M 500 232 L 506 350 M 314 225 C 312 270 312 320 312 350 M 440 244 L 466 244" className={LINE} strokeWidth={1} />
      <path d="M 306 350 L 626 350 M 330 300 C 400 294 500 295 608 304 M 106 296 L 190 292" className="fill-none stroke-film-muted" strokeWidth={1} />
      <path d="M 508 224 L 524 218 L 530 226 L 514 231 Z" className={FILM} strokeWidth={1.2} />
      <path d="M 93 262 L 104 262 L 105 284 L 93 284 Z M 94 330 L 128 330" className={LINE} strokeWidth={1.2} />
      {/* Front bumper with a chin lip */}
      <path d="M 874 346 L 850 352 L 786 357" className={LINE} strokeWidth={1} />
      <path d="M 874 326 L 858 328" className={LINE} strokeWidth={1} />
      {/* Seams where the pods rise out of the nose */}
      <path d="M 774 276 L 812 284 M 786 274 L 822 281" className="stroke-film-muted" strokeWidth={1} fill="none" />

      {/* Steering wheel seen through the side glass */}
      <g transform="translate(430 200)" data-part="steering" data-hl={hl("steering")} className="car-steering">
        <path d="M 2 8 L 28 26" className={LINE} strokeWidth={1.5} />
        <g className="car-steer-wheel">
          <ellipse rx={5} ry={20} transform="rotate(22)" className="car-hl-shape fill-film stroke-film-ink" strokeWidth={1.5} />
          <path d="M -4 -12 L 4 12" transform="rotate(22)" className={LINE} strokeWidth={1.2} />
        </g>
      </g>

      {/* Engine bay: a cutaway under the hood and nose, revealed when the hood lifts. Nothing in it sits behind the front wheel. */}
      <g className="car-bay" data-open={hoodOpen} data-active={bayHl}>
        <path
          d="M 527 246 C 600 253 680 265 742 276 C 790 284 828 294 850 304 L 852 354 L 527 354 Z"
          fill={`url(#hatch${uid})`}
          className="stroke-film-ink"
          strokeWidth={1.2}
          strokeDasharray="6 4"
        />
        {/* Cooling: radiator at the nose, hoses running back past the wheel */}
        <g data-part="cooling" data-hl={hl("cooling")} className="car-part">
          <path d="M 826 316 C 790 330 700 334 618 318 M 826 344 C 790 354 700 354 618 336" className="fill-none stroke-film-ink" strokeWidth={4} strokeLinecap="round" />
          <path d="M 826 316 C 790 330 700 334 618 318 M 826 344 C 790 354 700 354 618 336" className="fill-none stroke-film-rule" strokeWidth={1.6} strokeLinecap="round" />
          <rect x={826} y={304} width={14} height={48} rx={2} className="car-hl-shape fill-film stroke-film-ink" strokeWidth={1.5} />
          <path d="M 826 312 L 840 312 M 826 320 L 840 320 M 826 328 L 840 328 M 826 336 L 840 336 M 826 344 L 840 344" className="stroke-film-ink" strokeWidth={1} />
          <rect x={829} y={299} width={8} height={5} className="fill-film stroke-film-ink" strokeWidth={1} />
        </g>
        {/* Engine: block, head, intake. Behind the firewall edge, clear of the wheel. */}
        <g data-part="engine" data-hl={hl("engine")} className="car-part">
          <path d="M 556 253 L 600 253 L 604 266 L 552 266 Z" className="car-hl-shape fill-film stroke-film-ink" strokeWidth={1.2} />
          <rect x={544} y={266} width={68} height={22} rx={3} className="car-hl-shape fill-film stroke-film-ink" strokeWidth={1.5} />
          <rect x={538} y={288} width={80} height={60} rx={4} className="car-hl-shape fill-film stroke-film-ink" strokeWidth={1.5} />
          <circle cx={560} cy={277} r={2.2} className="fill-film-ink" />
          <circle cx={578} cy={277} r={2.2} className="fill-film-ink" />
          <circle cx={596} cy={277} r={2.2} className="fill-film-ink" />
          <path d="M 548 304 L 608 304 M 548 318 L 608 318 M 548 332 L 608 332" className="stroke-film-rule" strokeWidth={1} />
        </g>
        {/* Battery with its two terminals, ahead of the wheel */}
        <g data-part="battery" data-hl={hl("battery")} className="car-part">
          <rect x={758} y={292} width={42} height={22} rx={2} className="car-hl-shape fill-film stroke-film-ink" strokeWidth={1.5} />
          <rect x={764} y={288} width={7} height={4} className="fill-film-ink" />
          <rect x={787} y={288} width={7} height={4} className="fill-film-ink" />
          <path d="M 766 303 L 770 303 M 768 301 L 768 305 M 788 303 L 794 303" className="stroke-film-ink" strokeWidth={1} />
        </g>
      </g>

      {/* Hood: one panel with the body (same top curve), a thin shut line below it, hinged at the windscreen base. */}
      <g className="car-hood" data-part="hood" data-open={hoodOpen}>
        <path d="M 525 236 C 600 243 680 255 742 266 L 742 274 C 680 263 600 251 527 244 Z" className="fill-film stroke-none" />
        <path d="M 525 236 C 600 243 680 255 742 266" className={LINE} strokeWidth={1.5} strokeLinecap="round" />
        <path d="M 742 266 L 742 274 C 680 263 600 251 527 244 L 525 236" className={LINE} strokeWidth={1} strokeLinejoin="round" />
        <circle cx={527} cy={238} r={2.5} className="fill-film-ink" />
      </g>
      {/* Prop rod: unfolds from the bay to the underside of the lifted hood. */}
      <g transform="translate(652 268) rotate(-6.5)">
        <path d="M 0 0 L 0 -74.7" className="car-rod stroke-film-ink" strokeWidth={2} strokeLinecap="round" data-open={hoodOpen} />
      </g>

      {/* Wheel arches (dark wells) with a gap around the tyre, then the wheels */}
      <path d="M 181.3 360 A 62 62 0 1 1 298.7 360 Z" className="fill-film-rule stroke-film-ink" strokeWidth={1.5} />
      <path d="M 631.3 360 A 62 62 0 1 1 748.7 360 Z" className="fill-film-rule stroke-film-ink" strokeWidth={1.5} />
      <Wheel cx={240} cy={340} part="wheel-rear" />
      <Wheel cx={690} cy={340} part="wheel-front" steer />

      {/* Lights: lens glow, then the beam. They fade in after the pods have flipped up. */}
      <g className="car-light" data-on={lights} aria-hidden>
        <path d="M 826 271 L 1004 214 L 1004 338 L 826 281 Z" fill={`url(#${beamId})`} />
        <path d="M 838 267 L 1004 190 L 1004 236 L 838 274 Z" fill={`url(#${beamId})`} opacity={0.55} />
        <circle cx={817} cy={273} r={24} fill={`url(#${glowId})`} />
        <circle cx={829} cy={271} r={18} fill={`url(#${glowId})`} />
      </g>
    </svg>
  );
}
