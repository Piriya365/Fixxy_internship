import { afterEach, describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY, otherTheme, resolveTheme } from "./theme";

describe("resolveTheme", () => {
  it("prefers the stored choice over the system", () => {
    expect(resolveTheme("day", false)).toBe("day");
    expect(resolveTheme("night", true)).toBe("night");
  });

  it("follows the system when nothing valid is stored: light systems get Day shift", () => {
    expect(resolveTheme(null, true)).toBe("day");
    expect(resolveTheme(null, false)).toBe("night");
    expect(resolveTheme("sepia", true)).toBe("day");
    expect(resolveTheme("", false)).toBe("night");
  });

  it("otherTheme flips", () => {
    expect(otherTheme("night")).toBe("day");
    expect(otherTheme("day")).toBe("night");
  });
});

/** Run the real inline script, as the browser would before first paint. */
function runInitScript({ stored, prefersLight }: { stored?: string | null; prefersLight?: boolean }) {
  document.documentElement.removeAttribute("data-theme");
  window.localStorage.clear();
  if (stored != null) window.localStorage.setItem(THEME_STORAGE_KEY, stored);
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: query.includes("light") ? Boolean(prefersLight) : false, media: query })) as unknown as typeof window.matchMedia;
  try {
    new Function(THEME_INIT_SCRIPT)();
  } finally {
    window.matchMedia = original;
  }
  return document.documentElement.getAttribute("data-theme");
}

describe("THEME_INIT_SCRIPT (runs before paint)", () => {
  afterEach(() => document.documentElement.removeAttribute("data-theme"));

  it("applies the stored theme", () => {
    expect(runInitScript({ stored: "day", prefersLight: false })).toBe("day");
    expect(runInitScript({ stored: "night", prefersLight: true })).toBe("night");
  });

  it("falls back to the system preference when nothing is stored", () => {
    expect(runInitScript({ prefersLight: true })).toBe("day");
    expect(runInitScript({ prefersLight: false })).toBe("night");
  });

  it("ignores a junk stored value", () => {
    expect(runInitScript({ stored: "purple", prefersLight: true })).toBe("day");
  });

  it("agrees with resolveTheme for every combination", () => {
    for (const stored of [null, "day", "night", "x"]) {
      for (const prefersLight of [true, false]) {
        expect(runInitScript({ stored, prefersLight })).toBe(resolveTheme(stored, prefersLight));
      }
    }
  });

  it("does not throw when storage is blocked", () => {
    document.documentElement.removeAttribute("data-theme");
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error("blocked");
    };
    try {
      expect(() => new Function(THEME_INIT_SCRIPT)()).not.toThrow();
      expect(["day", "night"]).toContain(document.documentElement.getAttribute("data-theme"));
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});
