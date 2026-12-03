import { randomInt } from "node:crypto";

// No 0/O/1/I so codes are easy to read out over the phone.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomCode(prefix: "FX" | "BK"): string {
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${suffix}`;
}

/** Legacy documents have no code: derive a stable one from the document id (last 6 chars, upper-cased). */
export function codeFromId(prefix: "FX" | "BK", id: string): string {
  const tail = id.replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase().padStart(6, "0");
  return `${prefix}-${tail}`;
}
