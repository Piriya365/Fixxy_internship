import { Inject, Injectable } from "@nestjs/common";
import { allocateCode } from "../firebase/codes.js";
import { COL, FIRESTORE, runTx, type DocumentData, type Firestore, type RawDoc, type Transaction } from "../firebase/firestore.js";

@Injectable()
export class AppointmentsRepository {
  constructor(@Inject(FIRESTORE) private readonly db: Firestore) {}

  private col() {
    return this.db.collection(COL.appointments);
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

  async listOnDate(date: string): Promise<RawDoc[]> {
    const snap = await this.col().where("date", "==", date).get();
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }

  async getInTx(tx: Transaction, id: string): Promise<RawDoc | undefined> {
    const snap = await tx.get(this.col().doc(id));
    return snap.exists ? { id: snap.id, data: snap.data() ?? {} } : undefined;
  }

  /** The user's appointments, read inside the transaction (for the per-user caps). */
  async listForUserInTx(tx: Transaction, userId: string): Promise<RawDoc[]> {
    const snap = await tx.get(this.col().where("userId", "==", userId));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }

  /** All appointments on one date, read inside the transaction (slot capacity). */
  async listOnDateInTx(tx: Transaction, date: string): Promise<RawDoc[]> {
    const snap = await tx.get(this.col().where("date", "==", date));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }

  /**
   * Mutexes for a booking: per user (caps) and per slot (capacity). Each is read now and touched at write time, so
   * concurrent bookings that share a user or a slot conflict and retry one after the other, each re-reading the
   * committed state. Always acquired in the order user, then slot.
   */
  async lock(tx: Transaction, userId: string, date: string, timeSlot: string): Promise<() => void> {
    const userRef = this.db.collection(COL.userLocks).doc(`${userId}_appointments`);
    const slotRef = this.db.collection(COL.appointmentSlots).doc(`${date}_${timeSlot.replace(":", "")}`);
    await tx.get(userRef);
    await tx.get(slotRef);
    return () => {
      tx.set(userRef, { touchedAt: Date.now() });
      tx.set(slotRef, { date, timeSlot, touchedAt: Date.now() });
    };
  }

  allocateCode(tx: Transaction) {
    return allocateCode(this.db, tx, "BK");
  }

  newRef() {
    return this.col().doc();
  }

  create(tx: Transaction, ref: ReturnType<AppointmentsRepository["newRef"]>, data: DocumentData): void {
    tx.create(ref, data);
  }

  reserveCode(tx: Transaction, reservation: ReturnType<AppointmentsRepository["newRef"]>, appointmentId: string): void {
    tx.create(reservation, { kind: "appointment", appointmentId });
  }

  update(tx: Transaction, id: string, patch: DocumentData): void {
    tx.update(this.col().doc(id), patch);
  }
}
