/** "night" is the graphite theme (default for dark systems); "day" is the drafting-paper theme. */
export type Theme = "night" | "day";

export const THEME_STORAGE_KEY = "fixxy_theme";
export const THEME_LABEL: Record<Theme, string> = { night: "Night shift", day: "Day shift" };

export function isTheme(value: unknown): value is Theme {
  return value === "night" || value === "day";
}

export function otherTheme(theme: Theme): Theme {
  return theme === "night" ? "day" : "night";
}

/** The stored choice, else the system preference (light systems get Day shift). */
export function resolveTheme(stored: string | null, prefersLight: boolean): Theme {
  if (isTheme(stored)) return stored;
  return prefersLight ? "day" : "night";
}

/**
 * Runs in <head> before the first paint (no flash of the wrong theme). It must stay self-contained:
 * the string is inlined as-is, so keep it in sync with `resolveTheme`.
 */
export const THEME_INIT_SCRIPT = `(function(){var t;try{t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}if(t!=="day"&&t!=="night"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"day":"night"}document.documentElement.setAttribute("data-theme",t)})();`;
