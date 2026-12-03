"use client";

import { useState } from "react";
import type { Product } from "@fixxy/shared";
import { ProductCard } from "./ProductCard";
import { QuickView } from "./QuickView";

/** Hairline-divided catalog grid: the 1px gaps show the page's rule colour between cells. */
export function ProductGrid({ products }: { products: Product[] }) {
  const [quick, setQuick] = useState<Product | null>(null);
  return (
    <>
      <ul className="grid grid-cols-2 gap-px border border-ink-600 bg-ink-600 lg:grid-cols-3 xl:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} onQuickView={setQuick} />
        ))}
      </ul>
      <QuickView product={quick} onClose={() => setQuick(null)} />
    </>
  );
}
