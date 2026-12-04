import type { Metadata } from "next";
import { FREE_SHIPPING_THRESHOLD, type Product } from "@fixxy/shared";
import { getTranslations } from "next-intl/server";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { ShopControls } from "@/components/shop/ShopControls";
import { ButtonLink } from "@/components/ui/Button";
import { Container, EmptyState, Notice, PageHeader } from "@/components/ui/Layout";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/error-message.server";
import { baht } from "@/lib/format";
import { DEFAULT_FILTERS, filtersToQuery, hasActiveFilters, parseShopFilters, shopHref } from "@/lib/shop-query";
import { PackageIcon } from "@/components/ui/icons";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shop.meta");
  return { title: t("title"), description: t("description") };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ShopPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseShopFilters(await searchParams);
  const t = await getTranslations("shop.page");
  const errorText = await getErrorMessage();

  // Public data, fetched on the server. If the API is down the page still renders with a clear message.
  const [productsResult, brandsResult] = await Promise.allSettled([
    api.products.list(filtersToQuery(filters), { revalidate: 60 }),
    api.products.brands({ revalidate: 60 }),
  ]);
  const products: Product[] | null = productsResult.status === "fulfilled" ? productsResult.value : null;
  const brands = brandsResult.status === "fulfilled" ? brandsResult.value : [];

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description", { threshold: baht(FREE_SHIPPING_THRESHOLD) })}
        meta={products ? t("count", { count: products.length }) : undefined}
      />
      <Container className="space-y-6 py-8 sm:py-10">
        <ShopControls filters={filters} brands={brands} />

        {products === null ? (
          <Notice tone="error" title={t("unavailableTitle")}>
            <p>{productsResult.status === "rejected" ? errorText(productsResult.reason) : t("tryLater")}</p>
            <ButtonLink href={shopHref(filters)} variant="secondary" size="sm" className="mt-3">
              {t("tryAgain")}
            </ButtonLink>
          </Notice>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<PackageIcon size={26} />}
            title={hasActiveFilters(filters) ? t("noMatchTitle") : t("emptyTitle")}
            action={
              hasActiveFilters(filters) ? (
                <ButtonLink href={shopHref(DEFAULT_FILTERS)} variant="secondary">
                  {t("clearFilters")}
                </ButtonLink>
              ) : undefined
            }
          >
            {hasActiveFilters(filters) ? t("noMatchBody") : t("emptyBody")}
          </EmptyState>
        ) : (
          <ProductGrid products={products} />
        )}
      </Container>
    </>
  );
}
