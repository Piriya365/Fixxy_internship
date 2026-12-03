import type { ReactNode } from "react";
import { CheckIcon, ClockIcon, CloseIcon, WrenchIcon, type IconProps } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import type { Tone } from "@/lib/status";

/** A glyph per tone, so the status never relies on colour alone. */
const TONE_ICON: Partial<Record<Tone, (p: IconProps) => React.JSX.Element>> = {
  amber: ClockIcon,
  sky: WrenchIcon,
  green: CheckIcon,
  red: CloseIcon,
};

const FILM_TONES: Record<Tone, string> = {
  amber: "border-film-amber text-film-amber",
  sky: "border-film-sky text-film-sky",
  green: "border-film-green text-film-green",
  red: "border-film-red text-film-red",
  steel: "border-film-muted text-film-muted",
};

const TONES: Record<Tone, string> = {
  amber: "border-stamp-amber text-stamp-amber",
  sky: "border-stamp-sky text-stamp-sky",
  green: "border-stamp-green text-stamp-green",
  red: "border-stamp-red text-stamp-red",
  steel: "border-steel-400 text-steel-300",
};

interface StampProps {
  tone: Tone;
  children: ReactNode;
  /** `lg` is the big rubber stamp used on tickets; it lands with a small thunk. */
  size?: "sm" | "lg";
  /** Use darker inks when the stamp sits on drafting film. */
  surface?: "dark" | "film";
  className?: string;
}

/** A status marking: a boxed mono label, like a stamp on a job card. Colour is never the only signal; the text says it. */
export function Stamp({ tone, children, size = "sm", surface = "dark", className }: StampProps) {
  const Icon = TONE_ICON[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center border font-mono font-medium leading-none",
        (surface === "film" ? FILM_TONES : TONES)[tone],
        size === "sm" ? "px-1.5 py-1 text-xs" : "animate-stamp border-[3px] px-4 py-2 text-lg outline outline-1 outline-offset-2 outline-current",
        className,
      )}
    >
      {size === "sm" && Icon && <Icon size={12} weight="bold" className="mr-1 shrink-0" />}
      {children}
    </span>
  );
}
