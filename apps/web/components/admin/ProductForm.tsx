"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { PRODUCT_CATEGORIES, type Product, type ProductCategory, type ProductInput, type ProductUpdateInput } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { CloseButton, Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Layout";
import { api } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { isDataImage, isValidImageRef } from "@/lib/validation";
import { useToast } from "@/lib/toast-context";

/** Images that ship with the site; one click fills the path field. */
const LOCAL_IMAGES = ["product-01.png", "product_1_1.png", "product_2.png", "product_3.png", "product_4.png", "product_5.png", "product_6.png"];

interface FormState {
  name: string;
  brand: string;
  category: ProductCategory;
  price: string;
  originalPrice: string;
  stock: string;
  isSale: boolean;
  imageUrl: string;
  description: string;
}

function fromProduct(p: Product | null): FormState {
  return {
    name: p?.name ?? "",
    brand: p?.brand ?? "",
    category: p?.category ?? "parts",
    price: p ? String(p.price) : "",
    originalPrice: p?.originalPrice ? String(p.originalPrice) : "",
    stock: p ? String(p.stock) : "0",
    isSale: p?.isSale ?? false,
    // An embedded base64 image from the old site is shown in the preview but not put in the field: it can't be saved.
    imageUrl: isDataImage(p?.imageUrl) ? "" : (p?.imageUrl ?? ""),
    description: p?.description ?? "",
  };
}

/** A validation problem: a key under `admin.productForm.errors`, plus its values. */
export interface FormError {
  key: "nameBrand" | "price" | "image" | "salePrice" | "stock" | "delta" | "belowZero";
  values?: { current: number };
}

/** Validate the editable fields (everything except stock). Returns an error or the update body. */
export function toProductUpdate(f: FormState): { error: FormError } | { input: ProductUpdateInput } {
  const price = Number(f.price);
  if (!f.name.trim() || !f.brand.trim()) return { error: { key: "nameBrand" } };
  if (!Number.isInteger(price) || price < 1) return { error: { key: "price" } };
  if (f.imageUrl.trim() && !isValidImageRef(f.imageUrl)) return { error: { key: "image" } };
  let originalPrice: number | null = null;
  if (f.isSale) {
    originalPrice = Number(f.originalPrice);
    if (!Number.isInteger(originalPrice) || originalPrice <= price) return { error: { key: "salePrice" } };
  }
  return {
    input: {
      name: f.name.trim(),
      brand: f.brand.trim(),
      category: f.category,
      price,
      originalPrice,
      isSale: f.isSale,
      imageUrl: f.imageUrl.trim() || "/image/no_image.png",
      description: f.description.trim(),
    },
  };
}

/** Creating a product also needs its initial stock. */
export function toProductCreate(f: FormState): { error: FormError } | { input: ProductInput } {
  const result = toProductUpdate(f);
  if ("error" in result) return result;
  const stock = Number(f.stock);
  if (!Number.isInteger(stock) || stock < 0) return { error: { key: "stock" } };
  return { input: { ...result.input, stock } };
}

/** Parse the +/- stock delta: a non-zero whole number. */
export function parseStockDelta(value: string, current: number): { error: FormError } | { delta: number } {
  const delta = Number(value);
  if (!value.trim() || !Number.isInteger(delta) || delta === 0) return { error: { key: "delta" } };
  if (current + delta < 0) return { error: { key: "belowZero", values: { current } } };
  return { delta };
}

function Preview({ src, legacy }: { src: string; legacy?: string | null }) {
  const t = useTranslations("admin.productForm");
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const typed = src.trim();
  const value = typed || legacy || "";
  const ok = value && failedFor !== value && (value === legacy || isValidImageRef(value));
  return (
    <div className="on-film bg-grid relative grid aspect-square w-full max-w-48 place-items-center overflow-hidden bg-film">
      {ok ? (
        <Image
          key={value}
          src={value}
          alt={t("previewAlt")}
          fill
          sizes="192px"
          unoptimized
          onError={() => setFailedFor(value)}
          className="object-contain p-3 mix-blend-multiply"
        />
      ) : (
        <p className="px-3 text-center text-xs text-film-muted">{value ? t("previewBroken") : t("previewEmpty")}</p>
      )}
    </div>
  );
}

export function ProductForm({ product, open, onClose, onSaved }: { product: Product | null; open: boolean; onClose: () => void; onSaved: (p: Product) => void }) {
  const t = useTranslations("admin.productForm");
  const tStatus = useTranslations("status");
  const apiErrorText = useErrorMessage();
  const { toast } = useToast();
  const errorText = (e: FormError) => (e.key === "belowZero" ? t("errors.belowZero", { current: e.values?.current ?? 0 }) : t(`errors.${e.key}`));
  const [f, setF] = useState<FormState>(() => fromProduct(product));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stock, setStock] = useState(product?.stock ?? 0);
  const [delta, setDelta] = useState("");
  const [stockNote, setStockNote] = useState("");
  const [stockBusy, setStockBusy] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);

  const legacyImage = isDataImage(product?.imageUrl) ? (product?.imageUrl ?? null) : null;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setF((s) => ({ ...s, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const result = product ? toProductUpdate(f) : toProductCreate(f);
    if ("error" in result) {
      setError(errorText(result.error));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const saved = product
        ? await api.products.update(product.id, result.input as ProductUpdateInput)
        : await api.products.create(result.input as ProductInput);
      onSaved(saved);
      toast(product ? t("saved", { name: saved.name }) : t("added", { name: saved.name }), "success");
      onClose();
    } catch (err) {
      setError(apiErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  const applyStock = async () => {
    if (!product) return;
    const parsed = parseStockDelta(delta, stock);
    if ("error" in parsed) {
      setStockError(errorText(parsed.error));
      return;
    }
    setStockError(null);
    setStockBusy(true);
    try {
      const updated = await api.products.adjustStock(product.id, { delta: parsed.delta, note: stockNote.trim() || undefined });
      setStock(updated.stock);
      setDelta("");
      setStockNote("");
      onSaved(updated);
      toast(t("stockUpdated", { name: updated.name, stock: updated.stock }), "success");
    } catch (err) {
      setStockError(apiErrorText(err));
    } finally {
      setStockBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} label={product ? t("editTitle") : t("addTitle")} className="max-w-3xl">
      <form onSubmit={submit}>
        <div className="flex items-center justify-between border-b border-ink-600 px-5 py-3">
          <h2 className="font-display text-xl font-bold">{product ? t("editTitle") : t("addTitle")}</h2>
          <CloseButton onClick={onClose} label={t("close")} />
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField data-autofocus label={t("name")} required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={t("namePlaceholder")} className="sm:col-span-2" />
            <TextField label={t("brand")} required value={f.brand} onChange={(e) => set("brand", e.target.value)} placeholder={t("brandPlaceholder")} />
            <SelectField label={t("category")} value={f.category} onChange={(e) => set("category", e.target.value as ProductCategory)}>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {tStatus(`category.${c}`)}
                </option>
              ))}
            </SelectField>
            <TextField label={t("price")} required type="number" min={1} step={1} inputMode="numeric" value={f.price} onChange={(e) => set("price", e.target.value)} />
            {!product && (
              <TextField label={t("initialStock")} required type="number" min={0} step={1} inputMode="numeric" value={f.stock} onChange={(e) => set("stock", e.target.value)} />
            )}

            <label className="flex items-center gap-3 sm:col-span-2">
              <input type="checkbox" checked={f.isSale} onChange={(e) => set("isSale", e.target.checked)} className="size-4 accent-orange-500" />
              <span className="text-sm text-steel-200">{t("onSale")}</span>
            </label>
            {f.isSale && (
              <TextField
                label={t("originalPrice")}
                type="number"
                min={2}
                step={1}
                inputMode="numeric"
                value={f.originalPrice}
                onChange={(e) => set("originalPrice", e.target.value)}
                hint={t("originalPriceHint")}
                className="sm:col-span-2"
              />
            )}

            <TextField
              label={t("image")}
              value={f.imageUrl}
              onChange={(e) => set("imageUrl", e.target.value)}
              placeholder="/image/product_1_1.png"
              hint={
                legacyImage && !f.imageUrl.trim()
                  ? t("imageHintLegacy")
                  : t("imageHint")
              }
              className="sm:col-span-2"
            />
            <div className="flex flex-wrap gap-1.5 sm:col-span-2" role="group" aria-label={t("localImages")}>
              {LOCAL_IMAGES.map((file) => (
                <button
                  key={file}
                  type="button"
                  onClick={() => set("imageUrl", `/image/${file}`)}
                  className="border border-ink-600 px-2 py-1 font-mono text-xs text-steel-300 transition-colors hover:border-orange-400 hover:text-orange-300"
                >
                  {file}
                </button>
              ))}
            </div>

            <TextAreaField label={t("description")} rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} className="sm:col-span-2" />

            {product && (
              <fieldset className="grid gap-3 border border-ink-600 p-3 sm:col-span-2 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-end">
                <legend className="px-1 text-sm font-medium text-steel-300">
                  {t.rich("stockLegend", { stock, n: (chunks) => <span className="font-mono text-steel-100">{chunks}</span> })}
                </legend>
                <TextField
                  label={t("changeBy")}
                  type="number"
                  step={1}
                  inputMode="numeric"
                  placeholder={t("changeByPlaceholder")}
                  value={delta}
                  onChange={(e) => (setDelta(e.target.value), setStockError(null))}
                />
                <TextField label={t("stockNote")} maxLength={200} value={stockNote} onChange={(e) => setStockNote(e.target.value)} placeholder={t("stockNotePlaceholder")} />
                <Button variant="secondary" loading={stockBusy} onClick={applyStock}>
                  {t("apply")}
                </Button>
                {stockError && (
                  <div className="sm:col-span-3">
                    <Notice tone="error">{stockError}</Notice>
                  </div>
                )}
              </fieldset>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-steel-300">{t("preview")}</p>
            <Preview src={f.imageUrl} legacy={legacyImage} />
          </div>
        </div>

        {error && (
          <div className="px-5 pb-4">
            <Notice tone="error">{error}</Notice>
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-ink-600 px-5 py-4">
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={busy}>
            {product ? t("save") : t("addTitle")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
