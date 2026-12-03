// NEXT_PUBLIC_* values must be referenced statically so Next can inline them into the bundle.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/+$/, "");

/**
 * Firebase Web SDK settings. These are public by design (they identify the project, they don't grant access).
 * Each NEXT_PUBLIC_* value must be referenced statically so Next can inline it into the bundle.
 */
export const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

/** Sign-in needs at least these four; the rest only matter for Firebase services the web app doesn't use. */
export function isFirebaseConfigured(config: Partial<Record<keyof typeof FIREBASE_CONFIG, string>> = FIREBASE_CONFIG): boolean {
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
}

export const AUTH_CONFIGURED = isFirebaseConfigured();

export const SITE_NAME = "FIXXY MOTORSERVICE";
export const SUPPORT_PHONE = "053 439 3242";
export const SUPPORT_PHONE_HREF = "tel:+66534393242";

/**
 * Hostnames whose product images may go through the Next image optimizer (comma separated, https only).
 * Empty by default: images from any other host are served as-is (`unoptimized`), so an admin-pasted URL
 * can never make the server fetch arbitrary hosts.
 */
export const IMAGE_HOSTS: string[] = (process.env.NEXT_PUBLIC_IMAGE_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

/** Local /paths use the optimizer; remote URLs only when their host is explicitly allowed. */
export function canOptimizeImage(src: string, allowed: readonly string[] = IMAGE_HOSTS): boolean {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && allowed.includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}
