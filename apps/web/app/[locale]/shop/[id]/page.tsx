import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { cache } from "react";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, type Product } from "@fixxy/shared";
import { Price } from "@/components/shop/ProductCard";
import { ProductBuy } from "@/components/shop/ProductBuy";
import { ProductImage } from "@/components/shop/ProductImage";
import { StockBadge } from "@/components/shop/StockBadge";
import { Container, Notice } from "@/components/ui/Layout";
import { Link } from "@/i18n/navigation";
import { api, isApiError } from "@/lib/api";
import { baht, formatDateTime, partNumber } from "@/lib/format";

type Params = Promise<{ id: string }>;

type Loaded = { product: Product } | { error: string | null };

const load = cache(async (id: string): Promise<Loaded> => {
  try {
    return { product: await api.products.get(id, { revalidate: 60 }) };
  } catch (error) {
    if (isApiError(error) && error.status === 404) notFound();
    return { error: error instanceof Error ? error.message : null };
  }
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const result = await load(id);
  const t = await getTranslations("shop.product");
  if ("error" in result) return { title: t("unavailableMeta") };
  const { product } = result;
  return {
    title: product.name,
    description: product.description ? product.description.slice(0, 160) : t("metaDescription", { brand: product.brand, name: product.name }),
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { id } = await params;
  const result = await load(id);
  const t = await getTranslations("shop.product");
  const tPage = await getTranslations("shop.page");

  if ("error" in result) {
    return (
      <Container className="py-16">
        <Notice tone="error" title={t("errorTitle")}>
          <p>{result.error ?? tPage("tryLater")}</p>
          <p className="mt-3">
            <Link href="/shop" className="text-orange-300 underline underline-offset-2">
              {t("backToShop")}
            </Link>
          </p>
        </Notice>
      </Container>
    );
  }

  const { product } = result;
  const locale = await getLocale();
  const tSpecs = await getTranslations("shop.product.specs");
  const tStatus = await getTranslations("status");
  const categoryLabel = tStatus(`category.${product.category}`);
  return (
    <Container className="py-8 sm:py-12">
      <nav aria-label={t("breadcrumb")} className="mb-6 text-sm text-steel-400">
        <ol className="flex flex-wrap items-center gap-x-2">
          <li>
            <Link href="/shop" className="hover:text-orange-300">
              {t("shop")}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/shop?category=${product.category}`} className="hover:text-orange-300">
              {categoryLabel}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-steel-200">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductImage src={product.imageUrl} alt={product.name} sizes="(min-width: 1024px) 560px, 100vw" priority soldOut={product.stock <= 0} className="border border-ink-600" />

        <div>
          <p className="text-steel-400">
            {product.brand} <span className="ml-2 font-mono text-sm text-steel-500">{partNumber(product.id)}</span>
          </p>
          <h1 className="mt-1 font-display text-title font-bold">{product.name}</h1>
          <div className="mt-3 flex items-center gap-3">
            <StockBadge stock={product.stock} />
            {product.isSale && <span className="font-mono text-sm text-stamp-red">{t("onSale")}</span>}
          </div>

          <div className="mt-6">
            <Price product={product} size="lg" />
          </div>

          <p className="mt-6 max-w-prose text-steel-200">{product.description || t("noDescription")}</p>

          <div className="mt-8">
            <ProductBuy product={product} />
          </div>

          <dl className="mt-10 divide-y divide-ink-700 border-y border-ink-700 text-sm">
            {[
              [tSpecs("brand"), product.brand],
              [tSpecs("category"), categoryLabel],
              [tSpecs("partNumber"), partNumber(product.id).replace("P/N ", "")],
              [tSpecs("inStock"), product.stock > 0 ? tSpecs("units", { count: product.stock }) : tSpecs("none")],
              [tSpecs("shipping"), tSpecs("shippingValue", { fee: baht(SHIPPING_FEE), threshold: baht(FREE_SHIPPING_THRESHOLD) })],
              [tSpecs("listed"), formatDateTime(product.createdAt, locale)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-2.5">
                <dt className="text-steel-400">{label}</dt>
                <dd className="text-right font-mono text-steel-100">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Container>
  );
}
