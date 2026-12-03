import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, type Product } from "@fixxy/shared";
import { Price } from "@/components/shop/ProductCard";
import { ProductBuy } from "@/components/shop/ProductBuy";
import { ProductImage } from "@/components/shop/ProductImage";
import { StockBadge } from "@/components/shop/StockBadge";
import { Container, Notice } from "@/components/ui/Layout";
import { api, isApiError } from "@/lib/api";
import { baht, formatDateTime, partNumber } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/status";

type Params = Promise<{ id: string }>;

type Loaded = { product: Product } | { error: string };

const load = cache(async (id: string): Promise<Loaded> => {
  try {
    return { product: await api.products.get(id, { revalidate: 60 }) };
  } catch (error) {
    if (isApiError(error) && error.status === 404) notFound();
    return { error: error instanceof Error ? error.message : "Try again in a moment." };
  }
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const result = await load(id);
  if ("error" in result) return { title: "Part unavailable" };
  const { product } = result;
  return {
    title: product.name,
    description: product.description ? product.description.slice(0, 160) : `${product.brand} ${product.name} at FIXXY MOTORSERVICE.`,
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { id } = await params;
  const result = await load(id);

  if ("error" in result) {
    return (
      <Container className="py-16">
        <Notice tone="error" title="This part can't be shown right now">
          <p>{result.error}</p>
          <p className="mt-3">
            <Link href="/shop" className="text-orange-300 underline underline-offset-2">
              Back to the shop
            </Link>
          </p>
        </Notice>
      </Container>
    );
  }

  const { product } = result;
  return (
    <Container className="py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-steel-400">
        <ol className="flex flex-wrap items-center gap-x-2">
          <li>
            <Link href="/shop" className="hover:text-orange-300">
              Shop
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/shop?category=${product.category}`} className="hover:text-orange-300">
              {CATEGORY_LABEL[product.category]}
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
            {product.isSale && <span className="font-mono text-sm text-stamp-red">On sale</span>}
          </div>

          <div className="mt-6">
            <Price product={product} size="lg" />
          </div>

          <p className="mt-6 max-w-prose text-steel-200">{product.description || "No description yet."}</p>

          <div className="mt-8">
            <ProductBuy product={product} />
          </div>

          <dl className="mt-10 divide-y divide-ink-700 border-y border-ink-700 text-sm">
            {[
              ["Brand", product.brand],
              ["Category", CATEGORY_LABEL[product.category]],
              ["Part number", partNumber(product.id).replace("P/N ", "")],
              ["In stock", product.stock > 0 ? `${product.stock} units` : "None"],
              ["Shipping", `${baht(SHIPPING_FEE)}, free over ${baht(FREE_SHIPPING_THRESHOLD)}`],
              ["Listed", formatDateTime(product.createdAt)],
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
