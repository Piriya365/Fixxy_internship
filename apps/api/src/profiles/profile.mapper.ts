import type { Profile } from "@fixxy/shared";
import { EPOCH_ISO, str, toIso, type RawDoc } from "../firebase/firestore.js";

/** `users/{uid}` as written by the legacy app: { name, email, role, createdAt (ISO string) }. */
export function toProfile({ id, data }: RawDoc): Profile {
  const name = str(data["name"]).trim();
  const phone = str(data["phone"]).trim();
  return {
    id,
    email: str(data["email"]),
    fullName: name === "" ? null : name,
    phone: phone === "" ? null : phone,
    role: data["role"] === "admin" ? "admin" : "customer", // anything else (missing, typo) is a customer
    createdAt: toIso(data["createdAt"]) ?? EPOCH_ISO,
  };
}
