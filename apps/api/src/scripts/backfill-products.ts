import { PRODUCT_CATEGORIES } from "@fixxy/shared";
import { COL, runTx, type DocumentData, type Firestore } from "../firebase/firestore.js";
import { DEFAULT_CATEGORY, imageOf } from "../products/product.mapper.js";

export interface BackfillOptions {
  apply: boolean;
  /** stock written to products that have none (default 0 = "out of stock until counted") */
  stock: number;
}

export interface BackfillChange {
  id: string;
  name: string;
  patch: DocumentData;
}

/**
 * Fields to ADD to a legacy product so the new API sees real values instead of defaults. Existing valid values are
 * never changed, and `image` / base64 data are left as they are.
 */
export function backfillPatch(data: DocumentData, stock: number): DocumentData {
  const patch: DocumentData = {};
  if (!(PRODUCT_CATEGORIES as readonly unknown[]).includes(data["category"])) patch["category"] = DEFAULT_CATEGORY;
  if (typeof data["stock"] !== "number" || !Number.isFinite(data["stock"])) patch["stock"] = stock;
  if (typeof data["imageUrl"] !== "string" || data["imageUrl"].trim() === "") {
    const image = imageOf(data);
    // A base64 `image` is NOT duplicated into imageUrl: it could push the document past Firestore's 1 MiB limit,
    // and the API already reads `image` as a fallback.
    if (!image.startsWith("data:")) patch["imageUrl"] = image;
  }
  return patch;
}

export interface BackfillResult {
  total: number;
  changes: BackfillChange[];
  applied: boolean;
}

export async function backfillProducts(db: Firestore, options: BackfillOptions): Promise<BackfillResult> {
  if (!Number.isInteger(options.stock) || options.stock < 0) throw new Error("--stock must be a non-negative whole number");
  const snap = await db.collection(COL.products).get();
  const changes: BackfillChange[] = [];
  for (const doc of snap.docs) {
    const patch = backfillPatch(doc.data(), options.stock);
    if (Object.keys(patch).length > 0) changes.push({ id: doc.id, name: String(doc.get("name") ?? ""), patch });
  }

  if (options.apply) {
    for (const change of changes) {
      // Re-check inside a transaction so a product edited since the scan only gets the fields it still lacks.
      await runTx(db, async (tx) => {
        const ref = db.collection(COL.products).doc(change.id);
        const current = await tx.get(ref);
        if (!current.exists) return;
        const patch = backfillPatch(current.data() ?? {}, options.stock);
        if (Object.keys(patch).length > 0) tx.update(ref, patch);
      });
    }
  }
  return { total: snap.size, changes, applied: options.apply };
}
