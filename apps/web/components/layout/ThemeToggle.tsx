"use client";

import { useTranslations } from "next-intl";
import { MoonIcon, SunIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { otherTheme } from "@/lib/theme";
import { useTheme } from "@/lib/theme-context";

/** Night shift / Day shift. The label names the theme you will get, so it reads the same to everyone. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("common.theme");
  const { theme, toggleTheme } = useTheme();
  const label = t("switchTo", { theme: t(otherTheme(theme)) });
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn("grid size-10 place-items-center text-steel-300 transition-colors hover:text-orange-300", className)}
    >
      {theme === "night" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
