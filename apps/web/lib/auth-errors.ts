/** Turn a Firebase Auth error (or anything thrown) into a sentence a customer can act on. */
const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Email or password is wrong.",
  "auth/invalid-login-credentials": "Email or password is wrong.",
  "auth/wrong-password": "Email or password is wrong.",
  "auth/user-not-found": "Email or password is wrong.",
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/missing-password": "Enter your password.",
  "auth/email-already-in-use": "That email already has an account. Sign in instead.",
  "auth/weak-password": "Use a password with at least 6 characters.",
  "auth/user-disabled": "This account has been disabled. Contact the shop for help.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes, or reset your password.",
  "auth/network-request-failed": "Can't reach the sign-in service. Check your connection and try again.",
  "auth/popup-closed-by-user": "The Google window was closed before sign-in finished. Try again when you're ready.",
  "auth/cancelled-popup-request": "The Google window was closed before sign-in finished. Try again when you're ready.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/operation-not-allowed": "This sign-in method isn't turned on yet. Ask the shop to enable it in Firebase.",
  "auth/account-exists-with-different-credential": "That email is already used with a different sign-in method. Sign in with that method instead.",
  "auth/unauthorized-domain": "This site isn't allowed to sign in yet. Ask the shop to add its domain in Firebase.",
  "auth/requires-recent-login": "Sign in again to do that.",
};

export function authErrorCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "string" && code.startsWith("auth/")) return code;
  }
  return null;
}

export function authErrorMessage(error: unknown): string {
  const code = authErrorCode(error);
  if (code) return MESSAGES[code] ?? "Sign-in failed. Try again in a moment.";
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Try again.";
}

/** The person closed the Google window themselves: worth a quiet note, not a red error. */
export function isPopupDismissed(error: unknown): boolean {
  const code = authErrorCode(error);
  return code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request";
}

/** What the auth context throws: a ready-to-show message, plus whether the person simply closed the Google window. */
export class AuthFlowError extends Error {
  readonly dismissed: boolean;
  constructor(message: string, dismissed = false) {
    super(message);
    this.name = "AuthFlowError";
    this.dismissed = dismissed;
  }
}

export function toAuthFlowError(error: unknown): AuthFlowError {
  if (error instanceof AuthFlowError) return error;
  return new AuthFlowError(authErrorMessage(error), isPopupDismissed(error));
}
