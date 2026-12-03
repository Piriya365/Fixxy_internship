import type { DocumentReference } from "firebase-admin/firestore";
import type { Firestore, Transaction } from "./firestore.js";
import { COL } from "./firestore.js";
import { randomCode } from "../common/codes.js";

const MAX_ATTEMPTS = 10;

/**
 * Picks an unused human code and returns the doc ref to `tx.create()` for it. Must be called during the read phase
 * of the transaction. Since two concurrent transactions could pick the same free code, the reservation doc is
 * read inside the transaction, so a collision makes one of them retry with fresh data.
 */
export async function allocateCode(
  db: Firestore,
  tx: Transaction,
  prefix: "FX" | "BK",
): Promise<{ code: string; reservation: DocumentReference }> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const code = randomCode(prefix);
    const reservation = db.collection(COL.codes).doc(code);
    if (!(await tx.get(reservation)).exists) return { code, reservation };
  }
  throw new Error("Could not allocate a unique code");
}
