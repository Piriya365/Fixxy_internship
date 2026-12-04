import { routing } from "@/i18n/routing";

const FALLBACK_ORIGIN = "http://localhost";

/** "/th", "/en/..." etc.: a leading locale segment. */
const LOCALE_PREFIX = new RegExp(`^/(?:${routing.locales.join("|")})(?=/|$)`);

/**
 * Where to go after signing in. Only same-origin paths survive: the value is resolved against the
 * site origin, must stay on it, and is returned as pathname + search + hash. Anything else (other
 * origins, `//host`, backslash tricks, control characters, `javascript:` URLs) gives the fallback.
 *
 * The result is UNPREFIXED ("/account", not "/th/account"): the locale-aware router adds the current
 * locale, so a stored "/th/account" would otherwise become "/en/th/account".
 */
export function safeNext(
  next: string | null | undefined,
  fallback = "/",
  origin: string = typeof window !== "undefined" ? window.location.origin : FALLBACK_ORIGIN,
): string {
  if (!next) return fallback;
  // Browsers drop tabs/newlines and treat "\" like "/" when resolving, so refuse them outright.
  if (/[\u0000-\u001f\u007f\\]/.test(next) || !next.startsWith("/")) return fallback;
  let url: URL;
  try {
    url = new URL(next, origin);
  } catch {
    return fallback;
  }
  if (url.origin !== origin) return fallback;
  let pathname = url.pathname;
  while (LOCALE_PREFIX.test(pathname)) pathname = pathname.replace(LOCALE_PREFIX, "") || "/";
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return fallback;
  }
  // "/%09/evil.com" decodes to "/<tab>/evil.com", which some clients re-read as "//evil.com". Checked after
  // the locale is removed, so "/th//evil.com" can't turn into "//evil.com" either.
  if (pathname.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(decodedPath) || decodedPath.startsWith("//")) return fallback;
  return `${pathname}${url.search}${url.hash}`;
}
