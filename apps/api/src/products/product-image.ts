import { createHash } from "node:crypto";
import type { Product } from "@fixxy/shared";

/**
 * Legacy products keep their photo inline as a base64 `data:` URI (tens to hundreds of KB each). Sending those
 * in every catalogue response made the shop page ~600 KB and uncacheable, so responses carry a URL instead:
 * `GET /api/products/:id/image?v=<hash>` serves the decoded bytes with a long cache. The stored document is
 * never changed; `v` changes whenever the stored image does, so a cached copy is never stale.
 */

/** Raster types only: an SVG served from the API origin could run script if opened directly. */
const SERVABLE = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);

const DATA_URI = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i;

export function parseDataImage(uri: string): { mime: string; bytes: Buffer } | null {
  const m = DATA_URI.exec(uri);
  if (!m) return null;
  const mime = m[1]!.toLowerCase();
  if (!SERVABLE.has(mime)) return null;
  const bytes = Buffer.from(m[2]!.replace(/\s+/g, ""), "base64");
  return bytes.length > 0 ? { mime, bytes } : null;
}

export const imageVersion = (uri: string): string => createHash("sha256").update(uri).digest("hex").slice(0, 12);

export const servedImagePath = (id: string, uri: string): string => `/api/products/${encodeURIComponent(id)}/image?v=${imageVersion(uri)}`;

/** True for a URL this API handed out for product `id` (an admin form may send it back unchanged). */
export function isServedImageUrl(url: string | undefined, id: string): boolean {
  if (!url) return false;
  try {
    const { pathname } = new URL(url, "http://local");
    return pathname.endsWith(`/api/products/${encodeURIComponent(id)}/image`);
  } catch {
    return false;
  }
}

/** Origin the caller reached this API on, so the image URL works from wherever the response is used. */
export function publicOrigin(headers: Record<string, string | string[] | undefined>, fallbackHost: string): string {
  const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v)?.split(",")[0]?.trim();
  const host = first(headers["x-forwarded-host"]) || first(headers["host"]) || fallbackHost;
  // Only local development is plain http; everything deployed (Cloud Run, Hosting) is https.
  const proto = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ? "http" : "https";
  return `${proto}://${host}`;
}

/** Swaps a servable inline data: image for its served URL; anything else (path, https URL, SVG) is left as is. */
export function withServedImage(product: Product, origin: string): Product {
  const mime = /^data:([^;,]+);base64,/.exec(product.imageUrl)?.[1]?.toLowerCase();
  if (!mime || !SERVABLE.has(mime)) return product;
  return { ...product, imageUrl: origin + servedImagePath(product.id, product.imageUrl) };
}
