import { defineRouting } from "next-intl/routing";

/**
 * Every page lives under /en or /th. Unprefixed URLs are redirected in next.config.ts (no proxy: the
 * Node proxy is still experimental on OpenNext Cloudflare), to /th when the NEXT_LOCALE cookie says so,
 * else to English.
 */
export const routing = defineRouting({
  locales: ["en", "th"],
  defaultLocale: "en",
  localePrefix: "always",
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];

/** Intl locale tags. Thai uses the Buddhist calendar (พ.ศ.), as Thai customers expect on screen. */
export const INTL_LOCALE: Record<Locale, string> = { en: "en-GB", th: "th-TH-u-ca-buddhist" };
