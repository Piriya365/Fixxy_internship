import { Inject, Injectable } from "@nestjs/common";
import {
  COL,
  errorCode,
  FIRESTORE,
  GRPC_NOT_FOUND,
  runTx,
  type DocumentData,
  type Firestore,
  type RawDoc,
  type Transaction,
} from "../firebase/firestore.js";
import { stockOf } from "./product.mapper.js";

export type StockAdjustResult =
  | { kind: "ok"; doc: RawDoc }
  | { kind: "missing" }
  | { kind: "insufficient"; doc: RawDoc };

@Injectable()
export class ProductsRepository {
  constructor(@Inject(FIRESTORE) private readonly db: Firestore) {}

  private col() {
    return this.db.collection(COL.products);
  }

  /** Every product. The catalogue is small, so filtering/sorting happens in memory (no composite indexes, and legacy
   *  docs with missing fields are filtered on their *mapped* values). */
  async listAll(): Promise<RawDoc[]> {
    const snap = await this.col().get();
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }

  async findById(id: string): Promise<RawDoc | undefined> {
    const snap = await this.col().doc(id).get();
    return snap.exists ? { id: snap.id, data: snap.data() ?? {} } : undefined;
  }

  async create(data: DocumentData): Promise<RawDoc> {
    const ref = this.col().doc();
    await ref.create(data);
    return { id: ref.id, data };
  }

  /** Updates only the given fields (never `stock`), so concurrent stock changes are not clobbered. */
  async update(id: string, patch: DocumentData): Promise<RawDoc | undefined> {
    try {
      await this.col().doc(id).update(patch);
    } catch (err) {
      if (errorCode(err) === GRPC_NOT_FOUND) return undefined;
      throw err;
    }
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.col().doc(id).delete({ exists: true });
      return true;
    } catch (err) {
      if (errorCode(err) === GRPC_NOT_FOUND) return false;
      throw err;
    }
  }

  /** Transactional `stock = stock + delta`, refused when the result would be below 0. */
  adjustStock(id: string, delta: number, updatedAt: DocumentData["updatedAt"]): Promise<StockAdjustResult> {
    return runTx(this.db, async (tx) => {
      const ref = this.col().doc(id);
      const snap = await tx.get(ref);
      if (!snap.exists) return { kind: "missing" } as const;
      const data = snap.data() ?? {};
      const next = stockOf(data) + delta;
      if (next < 0) return { kind: "insufficient", doc: { id, data } } as const;
      tx.update(ref, { stock: next, updatedAt });
      return { kind: "ok", doc: { id, data: { ...data, stock: next, updatedAt } } } as const;
    });
  }

  // ---- used by OrdersService inside its transactions (reads first, then writes) ----

  /** Reads several products in the transaction. Missing ones come back as `undefined`. */
  async readMany(tx: Transaction, ids: readonly string[]): Promise<(RawDoc | undefined)[]> {
    if (ids.length === 0) return [];
    const snaps = await tx.getAll(...ids.map((id) => this.col().doc(id)));
    return snaps.map((s) => (s.exists ? { id: s.id, data: s.data() ?? {} } : undefined));
  }

  setStock(tx: Transaction, id: string, stock: number, updatedAt: DocumentData["updatedAt"]): void {
    tx.update(this.col().doc(id), { stock, updatedAt });
  }
}
