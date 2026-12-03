"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { PRODUCT_CATEGORIES, type Product, type ProductCategory, type ProductInput, type ProductUpdateInput } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { CloseButton, Dialog } from "@/components/ui/Dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Layout";
import { api, errorMessage } from "@/lib/api";
import { CATEGORY_LABEL } from "@/lib/status";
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

/** Validate the editable fields (everything except stock). Returns an error message or the update body. */
export function toProductUpdate(f: FormState): { error: string } | { input: ProductUpdateInput } {
  const price = Number(f.price);
  if (!f.name.trim() || !f.brand.trim()) return { error: "Name and brand are required." };
  if (!Number.isInteger(price) || price < 1) return { error: "Price must be a whole number of baht, 1 or more." };
  if (f.imageUrl.trim() && !isValidImageRef(f.imageUrl))
    return { error: "Image must be a path like /image/part.png (no ? or #) or an http(s) link. Base64 data isn't accepted." };
  let originalPrice: number | null = null;
  if (f.isSale) {
    originalPrice = Number(f.originalPrice);
    if (!Number.isInteger(originalPrice) || originalPrice <= price) return { error: "For a sale, the original price must be higher than the price." };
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
export function toProductCreate(f: FormState): { error: string } | { input: ProductInput } {
  const result = toProductUpdate(f);
  if ("error" in result) return result;
  const stock = Number(f.stock);
  if (!Number.isInteger(stock) || stock < 0) return { error: "Stock must be a whole number, 0 or more." };
  return { input: { ...result.input, stock } };
}

/** Parse the +/- stock delta: a non-zero whole number. */
export function parseStockDelta(value: string, current: number): { error: string } | { delta: number } {
  const delta = Number(value);
  if (!value.trim() || !Number.isInteger(delta) || delta === 0) return { error: "Enter a whole number other than 0, like 10 or -3." };
  if (current + delta < 0) return { error: `That would take stock below 0 (there are ${current}).` };
  return { delta };
}

function Preview({ src, legacy }: { src: string; legacy?: string | null }) {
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
          alt="Preview of the product image"
          fill
          sizes="192px"
          unoptimized
          onError={() => setFailedFor(value)}
          className="object-contain p-3 mix-blend-multiply"
        />
      ) : (
        <p className="px-3 text-center text-xs text-film-muted">{value ? "That path or URL can't be shown. Use /image/... or an http(s) link." : "Image preview appears here."}</p>
      )}
    </div>
  );
}

export function ProductForm({ product, open, onClose, onSaved }: { product: Product | null; open: boolean; onClose: () => void; onSaved: (p: Product) => void }) {
  const { toast } = useToast();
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
      setError(result.error);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const saved = product
        ? await api.products.update(product.id, result.input as ProductUpdateInput)
        : await api.products.create(result.input as ProductInput);
      onSaved(saved);
      toast(product ? `Saved ${saved.name}.` : `Added ${saved.name}.`, "success");
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const applyStock = async () => {
    if (!product) return;
    const parsed = parseStockDelta(delta, stock);
    if ("error" in parsed) {
      setStockError(parsed.error);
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
      toast(`Stock for ${updated.name} is now ${updated.stock}.`, "success");
    } catch (err) {
      setStockError(errorMessage(err));
    } finally {
      setStockBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} label={product ? "Edit product" : "Add product"} className="max-w-3xl">
      <form onSubmit={submit}>
        <div className="flex items-center justify-between border-b border-ink-600 px-5 py-3">
          <h2 className="font-display text-xl font-bold">{product ? "Edit product" : "Add product"}</h2>
          <CloseButton onClick={onClose} />
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField data-autofocus label="Name" required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Brembo brake pad" className="sm:col-span-2" />
            <TextField label="Brand" required value={f.brand} onChange={(e) => set("brand", e.target.value)} placeholder="Brembo" />
            <SelectField label="Category" value={f.category} onChange={(e) => set("category", e.target.value as ProductCategory)}>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </SelectField>
            <TextField label="Price (baht)" required type="number" min={1} step={1} inputMode="numeric" value={f.price} onChange={(e) => set("price", e.target.value)} />
            {!product && (
              <TextField label="Initial stock" required type="number" min={0} step={1} inputMode="numeric" value={f.stock} onChange={(e) => set("stock", e.target.value)} />
            )}

            <label className="flex items-center gap-3 sm:col-span-2">
              <input type="checkbox" checked={f.isSale} onChange={(e) => set("isSale", e.target.checked)} className="size-4 accent-orange-500" />
              <span className="text-sm text-steel-200">On sale</span>
            </label>
            {f.isSale && (
              <TextField
                label="Original price (baht)"
                type="number"
                min={2}
                step={1}
                inputMode="numeric"
                value={f.originalPrice}
                onChange={(e) => set("originalPrice", e.target.value)}
                hint="Shown crossed out next to the price."
                className="sm:col-span-2"
              />
            )}

            <TextField
              label="Image path or URL"
              value={f.imageUrl}
              onChange={(e) => set("imageUrl", e.target.value)}
              placeholder="/image/product_1_1.png"
              hint={
                legacyImage && !f.imageUrl.trim()
                  ? "This product has an image embedded by the old site, which can't be saved again. Add a path or link to replace it, or leave this empty to use the placeholder."
                  : "A file under /image/ (no ? or #) or an http(s) link. Embedded base64 images aren't accepted."
              }
              className="sm:col-span-2"
            />
            <div className="flex flex-wrap gap-1.5 sm:col-span-2" role="group" aria-label="Images that ship with the site">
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

            <TextAreaField label="Description" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} className="sm:col-span-2" />

            {product && (
              <fieldset className="grid gap-3 border border-ink-600 p-3 sm:col-span-2 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-end">
                <legend className="px-1 text-sm font-medium text-steel-300">
                  Stock: <span className="font-mono text-steel-100">{stock}</span> in stock
                </legend>
                <TextField
                  label="Change by"
                  type="number"
                  step={1}
                  inputMode="numeric"
                  placeholder="+10 or -3"
                  value={delta}
                  onChange={(e) => (setDelta(e.target.value), setStockError(null))}
                />
                <TextField label="Note (optional)" maxLength={200} value={stockNote} onChange={(e) => setStockNote(e.target.value)} placeholder="Delivery from supplier" />
                <Button variant="secondary" loading={stockBusy} onClick={applyStock}>
                  Apply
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
            <p className="mb-1.5 text-sm font-medium text-steel-300">Preview</p>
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
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {product ? "Save changes" : "Add product"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
