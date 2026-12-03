"use client";

import { MoonIcon, SunIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { THEME_LABEL, otherTheme } from "@/lib/theme";
import { useTheme } from "@/lib/theme-context";

/** Night shift / Day shift. The label names the theme you will get, so it reads the same to everyone. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const next = otherTheme(theme);
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${THEME_LABEL[next]}`}
      title={`Switch to ${THEME_LABEL[next]}`}
      className={cn("grid size-10 place-items-center text-steel-300 transition-colors hover:text-orange-300", className)}
    >
      {theme === "night" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
