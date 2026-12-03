import type { Metadata } from "next";
import type { Product } from "@fixxy/shared";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { ShopControls } from "@/components/shop/ShopControls";
import { ButtonLink } from "@/components/ui/Button";
import { Container, EmptyState, Notice, PageHeader } from "@/components/ui/Layout";
import { api, errorMessage } from "@/lib/api";
import { plural } from "@/lib/format";
import { DEFAULT_FILTERS, filtersToQuery, hasActiveFilters, parseShopFilters, shopHref } from "@/lib/shop-query";
import { PackageIcon } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Shop",
  description: "Auto parts, oil and fluids, tires, electrical parts and accessories from FIXXY MOTORSERVICE.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ShopPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = parseShopFilters(await searchParams);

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
        title="Shop"
        description="Parts, fluids, tires and electrical. Orders over ฿1,500 ship free."
        meta={products ? plural(products.length, "part") : undefined}
      />
      <Container className="space-y-6 py-8 sm:py-10">
        <ShopControls filters={filters} brands={brands} />

        {products === null ? (
          <Notice tone="error" title="The shop is unavailable right now">
            <p>{productsResult.status === "rejected" ? errorMessage(productsResult.reason) : "Try again in a moment."}</p>
            <ButtonLink href={shopHref(filters)} variant="secondary" size="sm" className="mt-3">
              Try again
            </ButtonLink>
          </Notice>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<PackageIcon size={26} />}
            title={hasActiveFilters(filters) ? "No parts match those filters" : "No parts listed yet"}
            action={
              hasActiveFilters(filters) ? (
                <ButtonLink href={shopHref(DEFAULT_FILTERS)} variant="secondary">
                  Clear filters
                </ButtonLink>
              ) : undefined
            }
          >
            {hasActiveFilters(filters) ? "Try a broader search or remove a filter." : "Check back soon, or call us to ask about a part."}
          </EmptyState>
        ) : (
          <ProductGrid products={products} />
        )}
      </Container>
    </>
  );
}
