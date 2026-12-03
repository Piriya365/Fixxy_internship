"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Product } from "@fixxy/shared";
import { StockBadge } from "@/components/shop/StockBadge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState, Notice } from "@/components/ui/Layout";
import { PackageIcon, PlusIcon } from "@/components/ui/icons";
import { api, errorMessage } from "@/lib/api";
import { baht, partNumber, plural } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/status";
import { useToast } from "@/lib/toast-context";
import { ProductForm } from "./ProductForm";

export function ProductManager({ openId, onOpened }: { openId: string | null; onOpened: () => void }) {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setProducts(await api.products.list({ sort: "name" }));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  // "Restock" on the low-stock list lands here with a product to edit.
  useEffect(() => {
    if (!openId || !products) return;
    const target = products.find((p) => p.id === openId);
    if (target) {
      setEditing(target);
      setFormOpen(true);
    }
    onOpened();
  }, [openId, products, onOpened]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? []).filter((p) => !q || `${p.name} ${p.brand} ${p.id}`.toLowerCase().includes(q));
  }, [products, query]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.products.remove(deleting.id);
      setProducts((list) => list?.filter((p) => p.id !== deleting.id) ?? null);
      toast(`Deleted ${deleting.name}.`, "info");
      setDeleting(null);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };

  if (error)
    return (
      <Notice tone="error" title="Couldn't load products">
        <p>{error}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void load()}>
          Try again
        </Button>
      </Notice>
    );
  if (!products) return <div className="h-40 animate-pulse bg-ink-800" aria-busy="true" aria-label="Loading products" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label htmlFor="product-filter" className="sr-only">
            Filter products
          </label>
          <input
            id="product-filter"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name or brand"
            className="h-9 w-56 border border-ink-600 border-b-2 bg-ink-900 px-3 text-sm text-steel-100 placeholder:text-steel-500 focus:border-b-orange-500 focus-visible:outline-none"
          />
          <span className="font-mono text-sm text-steel-400">{plural(visible.length, "product")}</span>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <PlusIcon width={16} height={16} /> Add product
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={<PackageIcon size={26} />} title={products.length === 0 ? "No products yet" : "No products match"}>
          {products.length === 0 ? "Add the first product to start the shop." : "Try another name or brand."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-ink-700 border border-ink-600 bg-ink-900">
          {visible.map((p) => (
            <li key={p.id} className="grid grid-cols-[3.5rem_1fr] items-center gap-x-4 gap-y-2 px-3 py-3 md:grid-cols-[3.5rem_minmax(0,1.6fr)_7rem_7rem_9rem_auto]">
              <div className="on-film relative size-14 bg-film">
                <Image src={p.imageUrl || "/image/no_image.png"} alt="" fill sizes="56px" unoptimized className="object-contain p-1 mix-blend-multiply" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-semibold text-steel-100">{p.name}</p>
                <p className="text-sm text-steel-400">
                  {p.brand} <span className="ml-1 font-mono text-xs text-steel-500">{partNumber(p.id)}</span>
                </p>
              </div>
              <p className="col-start-2 text-sm text-steel-300 md:col-start-auto">{CATEGORY_LABEL[p.category]}</p>
              <p className="col-start-2 font-mono text-sm md:col-start-auto">
                {baht(p.price)}
                {p.isSale && p.originalPrice ? <del className="ml-2 text-steel-500">{baht(p.originalPrice)}</del> : null}
              </p>
              <div className="col-start-2 md:col-start-auto">
                <StockBadge stock={p.stock} />
              </div>
              <div className="col-start-2 flex gap-2 md:col-start-auto md:justify-end">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Edit ${p.name}`}
                  onClick={() => {
                    setEditing(p);
                    setFormOpen(true);
                  }}
                >
                  Edit
                </Button>
                <Button variant="danger" size="sm" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Remount the form for each product so its fields start from that product. */}
      <ProductForm
        key={`${editing?.id ?? "new"}-${formOpen}`}
        product={editing}
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={(saved) =>
          setProducts((list) => {
            if (!list) return list;
            return list.some((p) => p.id === saved.id) ? list.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...list];
          })
        }
      />

      <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)} label="Delete product" className="max-w-md">
        {deleting && (
          <div className="p-5">
            <h2 className="font-display text-xl font-bold">Delete {deleting.name}?</h2>
            <p className="mt-2 text-steel-300">It disappears from the shop. Past orders keep their own copy of the item. This can't be undone.</p>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" data-autofocus onClick={() => setDeleting(null)}>
                Keep it
              </Button>
              <Button variant="danger" loading={busy} onClick={confirmDelete}>
                Delete product
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
