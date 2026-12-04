/** Mirrors the API rule for phone fields: ^[0-9+\-\s()]{6,20}$ */
const PHONE = /^[0-9+\-\s()]{6,20}$/;

export function isValidPhone(value: string): boolean {
  return PHONE.test(value.trim());
}

/*
 * The message for an invalid phone lives in each form's own namespace (e.g. `booking`, `cart`, `account`),
 * so it is translated with the rest of that form. This module stays free of user-visible text.
 */

/**
 * The API accepts a plain /path (no `?` or `#`) or an http(s) URL for product images. Never base64,
 * protocol-relative URLs or backslashes.
 */
export function isValidImageRef(value: string): boolean {
  const v = value.trim();
  if (!v || /[\s\\\u0000-\u001f]/.test(v) && !/^https?:\/\//i.test(v)) return false;
  if (v.startsWith("//")) return false;
  if (v.startsWith("/")) return !/[?#]/.test(v) && !/[\\\u0000-\u001f\s]/.test(v);
  return /^https?:\/\/\S+$/i.test(v);
}

/** Old products may carry an embedded base64 image. It can be shown, but never saved again. */
export function isDataImage(value: string | null | undefined): boolean {
  return typeof value === "string" && /^data:image\//i.test(value.trim());
}
