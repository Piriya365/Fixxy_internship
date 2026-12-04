import type { CSSProperties } from "react";

/**
 * A short streak of light that runs around its parent's border. Adapted from Magic UI's BorderBeam
 * (MIT, see LICENSE-magicui.md) with the animation moved from `motion` to CSS (`.border-beam` in
 * globals.css). The parent needs `position: relative`. Decorative only; hidden under reduced motion.
 */
export function BorderBeam({
  size = 120,
  duration = 8,
  width = 1,
  from = "var(--color-orange-500)",
  to = "var(--color-orange-300)",
}: {
  /** Length of the streak in px. */
  size?: number;
  /** Seconds per lap. */
  duration?: number;
  /** Border width in px. */
  width?: number;
  from?: string;
  to?: string;
}) {
  return (
    <div
      aria-hidden
      className="border-beam"
      style={{ "--beam-size": `${size}px`, "--beam-duration": `${duration}s`, "--beam-width": `${width}px`, "--beam-from": from, "--beam-to": to } as CSSProperties}
    >
      <div className="border-beam-dot" />
    </div>
  );
}
