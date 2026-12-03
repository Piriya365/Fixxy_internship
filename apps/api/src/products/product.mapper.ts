import { PRODUCT_CATEGORIES, type Product, type ProductCategory } from "@fixxy/shared";
import { EPOCH_ISO, isRecord, num, str, toIso, type RawDoc } from "../firebase/firestore.js";

export const DEFAULT_IMAGE_URL = "/image/no_image.png";
export const DEFAULT_CATEGORY: ProductCategory = "parts";

const isCategory = (v: unknown): v is ProductCategory => (PRODUCT_CATEGORIES as readonly unknown[]).includes(v);

/** Stock as a non-negative whole number; legacy docs have no stock field, which reads as 0 (out of stock). */
export function stockOf(data: Record<string, unknown>): number {
  const n = num(data["stock"], 0);
  return n > 0 ? Math.trunc(n) : 0;
}

/** Image source of a legacy or new doc: `imageUrl` (new) else `image` (legacy; may be a base64 data: URI). */
export function imageOf(data: Record<string, unknown>): string {
  for (const key of ["imageUrl", "image"]) {
    const v = data[key];
    if (typeof v === "string" && v.trim() !== "") return v;
  }
  return DEFAULT_IMAGE_URL;
}

/**
 * Reads a product document written by either the legacy app (name, brand, price, originalPrice, image,
 * description, isSale, createdAt, updatedAt) or this API, with safe defaults for everything missing.
 */
export function toProduct({ id, data }: RawDoc): Product {
  const createdAt = toIso(data["createdAt"]) ?? toIso(data["updatedAt"]) ?? EPOCH_ISO;
  const original = num(data["originalPrice"], 0);
  return {
    id,
    name: str(data["name"]),
    brand: str(data["brand"]),
    category: isCategory(data["category"]) ? data["category"] : DEFAULT_CATEGORY,
    price: Math.max(0, Math.round(num(data["price"], 0))),
    originalPrice: original > 0 ? Math.round(original) : null,
    imageUrl: imageOf(isRecord(data) ? data : {}),
    description: str(data["description"]),
    isSale: data["isSale"] === true,
    stock: stockOf(data),
    createdAt,
    updatedAt: toIso(data["updatedAt"]) ?? createdAt,
  };
}
