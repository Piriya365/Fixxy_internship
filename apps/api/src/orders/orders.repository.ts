import { Inject, Injectable } from "@nestjs/common";
import { allocateCode } from "../firebase/codes.js";
import {
  COL,
  FIRESTORE,
  runTx,
  type DocumentData,
  type Firestore,
  type RawDoc,
  type Transaction,
} from "../firebase/firestore.js";
import { statusOf } from "./order.mapper.js";

@Injectable()
export class OrdersRepository {
  constructor(@Inject(FIRESTORE) private readonly db: Firestore) {}

  private col() {
    return this.db.collection(COL.orders);
  }

  /** Runs `fn` in a Firestore transaction (retried automatically on contention; all reads must precede writes). */
  transaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
    return runTx(this.db, fn);
  }

  /** Unsorted. Pass a userId to restrict to one customer (single-field filter: no composite index needed). */
  async list(userId?: string): Promise<RawDoc[]> {
    const snap = await (userId ? this.col().where("userId", "==", userId).get() : this.col().get());
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }

  async findById(id: string): Promise<RawDoc | undefined> {
    const snap = await this.col().doc(id).get();
    return snap.exists ? { id: snap.id, data: snap.data() ?? {} } : undefined;
  }

  async getInTx(tx: Transaction, id: string): Promise<RawDoc | undefined> {
    const snap = await tx.get(this.col().doc(id));
    return snap.exists ? { id: snap.id, data: snap.data() ?? {} } : undefined;
  }

  /**
   * Per-user mutex for the pending-orders cap. Reads the user's lock doc (so the transaction depends on it) and
   * returns a function that touches it at write time: two concurrent checkouts by one user both write this doc,
   * so Firestore makes one retry after the other commits, and it then sees the committed count.
   */
  async lockUser(tx: Transaction, userId: string): Promise<() => void> {
    const ref = this.db.collection(COL.userLocks).doc(`${userId}_orders`);
    await tx.get(ref);
    return () => tx.set(ref, { touchedAt: Date.now() });
  }

  /** The user's orders currently pending, read inside the transaction. */
  async countPendingForUser(tx: Transaction, userId: string): Promise<number> {
    const snap = await tx.get(this.col().where("userId", "==", userId));
    return snap.docs.filter((d) => statusOf(d.data()) === "pending").length;
  }

  allocateCode(tx: Transaction) {
    return allocateCode(this.db, tx, "FX");
  }

  newRef() {
    return this.col().doc();
  }

  create(tx: Transaction, ref: ReturnType<OrdersRepository["newRef"]>, data: DocumentData): void {
    tx.create(ref, data);
  }

  reserveCode(tx: Transaction, reservation: ReturnType<OrdersRepository["newRef"]>, orderId: string): void {
    tx.create(reservation, { kind: "order", orderId });
  }

  update(tx: Transaction, id: string, patch: DocumentData): void {
    tx.update(this.col().doc(id), patch);
  }
}
