import en from "@/messages/en/auth.json";

/** A message key under `auth.errors`. Components translate it: `useTranslations("auth.errors")(key)`. */
export type AuthErrorKey = keyof typeof en.errors;

/** Turn a Firebase Auth error code into the key of a sentence a customer can act on. */
const KEYS: Record<string, AuthErrorKey> = {
  "auth/invalid-credential": "wrongCredentials",
  "auth/invalid-login-credentials": "wrongCredentials",
  "auth/wrong-password": "wrongCredentials",
  "auth/user-not-found": "wrongCredentials",
  "auth/invalid-email": "invalidEmail",
  "auth/missing-password": "missingPassword",
  "auth/email-already-in-use": "emailInUse",
  "auth/weak-password": "weakPassword",
  "auth/user-disabled": "userDisabled",
  "auth/too-many-requests": "tooManyRequests",
  "auth/network-request-failed": "network",
  "auth/popup-closed-by-user": "popupClosed",
  "auth/cancelled-popup-request": "popupClosed",
  "auth/popup-blocked": "popupBlocked",
  "auth/operation-not-allowed": "notEnabled",
  "auth/account-exists-with-different-credential": "differentCredential",
  "auth/unauthorized-domain": "unauthorizedDomain",
  "auth/requires-recent-login": "recentLogin",
};

export function authErrorCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "string" && code.startsWith("auth/")) return code;
  }
  return null;
}

/** The message key for anything thrown. Raw Firebase or other English text is never shown. */
export function authErrorKey(error: unknown): AuthErrorKey {
  if (error instanceof AuthFlowError) return error.key;
  const code = authErrorCode(error);
  if (code) return KEYS[code] ?? "failed";
  return "unknown";
}

/** The person closed the Google window themselves: worth a quiet note, not a red error. */
export function isPopupDismissed(error: unknown): boolean {
  const code = authErrorCode(error);
  return code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request";
}

/**
 * What the auth context throws: the message key to show, plus whether the person simply closed the
 * Google window. `message` is the English text, for logs only; the UI translates `key`.
 */
export class AuthFlowError extends Error {
  readonly key: AuthErrorKey;
  readonly dismissed: boolean;
  constructor(key: AuthErrorKey, dismissed = false) {
    super(en.errors[key]);
    this.name = "AuthFlowError";
    this.key = key;
    this.dismissed = dismissed;
  }
}

export function toAuthFlowError(error: unknown): AuthFlowError {
  if (error instanceof AuthFlowError) return error;
  return new AuthFlowError(authErrorKey(error), isPopupDismissed(error));
}
