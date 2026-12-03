import { Inject, Injectable } from "@nestjs/common";
import { COL, errorCode, GRPC_ALREADY_EXISTS, GRPC_NOT_FOUND, FIRESTORE, type Firestore, type RawDoc } from "../firebase/firestore.js";

@Injectable()
export class ProfilesRepository {
  constructor(@Inject(FIRESTORE) private readonly db: Firestore) {}

  async findById(uid: string): Promise<RawDoc | undefined> {
    const snap = await this.db.collection(COL.users).doc(uid).get();
    return snap.exists ? { id: snap.id, data: snap.data() ?? {} } : undefined;
  }

  /**
   * Returns `users/{uid}`, creating it on first sight with role "customer" and keeping `email` in sync.
   * `role` is only ever written here as "customer" on creation: never from client input, and never overwritten,
   * so admins promoted in the Firebase console keep their role. Legacy docs keep their own `createdAt` (ISO string).
   */
  async upsert(uid: string, email: string, name: string, nowIso: string): Promise<RawDoc> {
    const ref = this.db.collection(COL.users).doc(uid);
    const existing = await ref.get();
    if (existing.exists) {
      const data = existing.data() ?? {};
      if (email && data["email"] !== email) {
        await ref.update({ email });
        return { id: uid, data: { ...data, email } };
      }
      return { id: uid, data };
    }
    const data = { email, name, phone: "", role: "customer", createdAt: nowIso };
    try {
      await ref.create(data);
      return { id: uid, data };
    } catch (err) {
      if (errorCode(err) !== GRPC_ALREADY_EXISTS) throw err;
      const raced = await this.findById(uid); // another request created it between our read and create
      if (!raced) throw err;
      return raced;
    }
  }

  async update(uid: string, patch: { name?: string; phone?: string }): Promise<RawDoc | undefined> {
    const ref = this.db.collection(COL.users).doc(uid);
    try {
      await ref.update({ ...patch });
    } catch (err) {
      if (errorCode(err) === GRPC_NOT_FOUND) return undefined;
      throw err;
    }
    return this.findById(uid);
  }

  /** Only the role field is read, so this stays cheap as the user list grows. */
  async countCustomers(): Promise<number> {
    const snap = await this.db.collection(COL.users).select("role").get();
    return snap.docs.filter((d) => d.get("role") !== "admin").length;
  }
}
