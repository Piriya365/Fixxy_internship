import { PRODUCT_CATEGORIES, PRODUCT_SORTS, type ProductCategory, type ProductSort } from "@fixxy/shared";
import type { ProductQuery } from "./api";

export const SORT_LABEL: Record<ProductSort, string> = {
  newest: "Newest",
  price_asc: "Price, low to high",
  price_desc: "Price, high to low",
  name: "Name, A to Z",
};

export interface ShopFilters {
  q: string;
  category: ProductCategory | null;
  brand: string | null;
  sort: ProductSort;
  sale: boolean;
}

export const DEFAULT_FILTERS: ShopFilters = { q: "", category: null, brand: null, sort: "newest", sale: false };

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

function first(raw: RawParams, key: string): string | undefined {
  if (raw instanceof URLSearchParams) return raw.get(key) ?? undefined;
  const v = raw[key];
  return Array.isArray(v) ? v[0] : v;
}

/** Read filters from page `searchParams` or a URLSearchParams, ignoring anything invalid. */
export function parseShopFilters(raw: RawParams): ShopFilters {
  const category = first(raw, "category");
  const sort = first(raw, "sort");
  const brand = first(raw, "brand")?.trim();
  return {
    q: first(raw, "q")?.trim().slice(0, 80) ?? "",
    category: PRODUCT_CATEGORIES.find((c) => c === category) ?? null,
    brand: brand ? brand : null,
    sort: PRODUCT_SORTS.find((s) => s === sort) ?? "newest",
    sale: first(raw, "sale") === "true",
  };
}

/** Only non-default values go into the URL. */
export function filtersToSearchParams(filters: ShopFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.brand) params.set("brand", filters.brand);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.sale) params.set("sale", "true");
  return params;
}

export function filtersToQuery(filters: ShopFilters): ProductQuery {
  return {
    q: filters.q || undefined,
    category: filters.category ?? undefined,
    brand: filters.brand ?? undefined,
    sort: filters.sort,
    sale: filters.sale || undefined,
  };
}

export function hasActiveFilters(filters: ShopFilters): boolean {
  return Boolean(filters.q || filters.category || filters.brand || filters.sale || filters.sort !== "newest");
}

export function shopHref(filters: ShopFilters): string {
  const qs = filtersToSearchParams(filters).toString();
  return qs ? `/shop?${qs}` : "/shop";
}
