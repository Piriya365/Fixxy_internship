"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { PRODUCT_CATEGORIES, PRODUCT_SORTS, type ProductSort } from "@fixxy/shared";
import { Spinner } from "@/components/ui/Button";
import { SearchIcon } from "@/components/ui/icons";
import { Link, getPathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import {
  DEFAULT_FILTERS,
  hasActiveFilters,
  shopHref,
  type ShopFilters,
} from "@/lib/shop-query";

const SELECT =
  "h-10 appearance-none border border-ink-600 bg-ink-900 pl-3 pr-8 text-sm text-steel-100 hover:border-steel-400 focus-visible:outline-offset-2";

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%238d949a' stroke-width='1.5'/%3E%3C/svg%3E\")";

/**
 * Search, category chips, brand, sort and the on-sale switch. Every control writes to the URL
 * (`/shop?q=&category=&brand=&sort=&sale=true`), and the server re-renders the product list.
 */
export function ShopControls({ filters, brands }: { filters: ShopFilters; brands: string[] }) {
  const t = useTranslations("shop.controls");
  const tSort = useTranslations("shop.sort");
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(filters.q);
  const lastPushed = useRef(filters.q);

  const go = (next: ShopFilters) => startTransition(() => router.replace(shopHref(next), { scroll: false }));

  // Keep the box in sync when the URL changes elsewhere (chips, back button, "clear filters").
  useEffect(() => {
    if (filters.q !== lastPushed.current) {
      lastPushed.current = filters.q;
      setSearch(filters.q);
    }
  }, [filters.q]);

  // Typing searches after a short pause.
  useEffect(() => {
    const q = search.trim();
    if (q === filters.q) return;
    const timer = setTimeout(() => {
      lastPushed.current = q;
      go({ ...filters, q });
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const chip = (label: string, category: ShopFilters["category"]) => {
    const selected = filters.category === category;
    return (
      <li key={category ?? "all"}>
        <Link
          href={shopHref({ ...filters, category })}
          replace
          scroll={false}
          aria-current={selected ? "true" : undefined}
          className={cn(
            "inline-flex h-9 items-center border px-3.5 text-sm transition-colors",
            selected
              ? "border-orange-500 bg-orange-500 font-semibold text-on-accent focus-visible:outline-offset-[-4px] focus-visible:outline-on-accent"
              : "border-ink-600 text-steel-300 hover:border-steel-400 hover:text-steel-100",
          )}
        >
          {label}
        </Link>
      </li>
    );
  };

  return (
    <div aria-busy={pending} className="space-y-4">
      <form
        role="search"
        action={getPathname({ href: "/shop", locale })}
        onSubmit={(e) => {
          e.preventDefault();
          lastPushed.current = search.trim();
          go({ ...filters, q: search.trim() });
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <div className="relative min-w-0 flex-1 basis-64">
          <SearchIcon width={18} height={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-steel-400" />
          <input
            type="search"
            name="q"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            className="h-10 w-full border border-ink-600 border-b-2 bg-ink-900 pl-10 pr-3 text-steel-100 placeholder:text-steel-500 hover:border-ink-600 focus:border-b-orange-500 focus-visible:outline-none"
          />
        </div>

        <label className="sr-only" htmlFor="shop-brand">
          {t("brand")}
        </label>
        <select
          id="shop-brand"
          value={filters.brand ?? ""}
          onChange={(e) => go({ ...filters, brand: e.target.value || null })}
          className={SELECT}
          style={{ backgroundImage: CHEVRON, backgroundRepeat: "no-repeat", backgroundPosition: "right 0.6rem center", backgroundSize: "12px" }}
        >
          <option value="">{t("allBrands")}</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
          {filters.brand && !brands.includes(filters.brand) && <option value={filters.brand}>{filters.brand}</option>}
        </select>

        <label className="sr-only" htmlFor="shop-sort">
          {t("sortBy")}
        </label>
        <select
          id="shop-sort"
          value={filters.sort}
          onChange={(e) => go({ ...filters, sort: e.target.value as ProductSort })}
          className={SELECT}
          style={{ backgroundImage: CHEVRON, backgroundRepeat: "no-repeat", backgroundPosition: "right 0.6rem center", backgroundSize: "12px" }}
        >
          {PRODUCT_SORTS.map((s) => (
            <option key={s} value={s}>
              {tSort(s)}
            </option>
          ))}
        </select>

        <button
          type="button"
          role="switch"
          aria-checked={filters.sale}
          onClick={() => go({ ...filters, sale: !filters.sale })}
          className="flex h-10 items-center gap-2.5 pr-1 text-sm text-steel-200"
        >
          <span
            aria-hidden
            className={cn(
              "relative h-5 w-9 border transition-colors",
              filters.sale ? "border-orange-500 bg-orange-500" : "border-ink-600 bg-ink-900",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-3.5 transition-[left] duration-150",
                filters.sale ? "left-[1.1rem] bg-ink-950" : "left-0.5 bg-steel-400",
              )}
            />
          </span>
          {t("onSale")}
        </button>
        <noscript>
          <button type="submit">{t("search")}</button>
        </noscript>
        {pending && <Spinner className="text-steel-400" />}
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul aria-label={t("category")} className="flex flex-wrap gap-2">
          {chip(t("all"), null)}
          {PRODUCT_CATEGORIES.map((c) => chip(tStatus(`category.${c}`), c))}
        </ul>
        {hasActiveFilters(filters) && (
          <Link href={shopHref(DEFAULT_FILTERS)} replace scroll={false} className="text-sm text-orange-300 underline underline-offset-2 hover:text-orange-400">
            {t("clearFilters")}
          </Link>
        )}
      </div>
    </div>
  );
}
