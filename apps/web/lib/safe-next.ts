const FALLBACK_ORIGIN = "http://localhost";

/**
 * Where to go after signing in. Only same-origin paths survive: the value is resolved against the
 * site origin, must stay on it, and is returned as pathname + search + hash. Anything else (other
 * origins, `//host`, backslash tricks, control characters, `javascript:` URLs) gives the fallback.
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
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(url.pathname);
  } catch {
    return fallback;
  }
  // "/%09/evil.com" decodes to "/<tab>/evil.com", which some clients re-read as "//evil.com".
  if (/[\u0000-\u001f\u007f\\]/.test(decodedPath) || decodedPath.startsWith("//")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
