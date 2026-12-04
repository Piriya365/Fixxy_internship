import { describe, expect, it } from "vitest";
import en from "@/messages/en/auth.json";
import th from "@/messages/th/auth.json";
import { AuthFlowError, authErrorKey, isPopupDismissed, toAuthFlowError } from "./auth-errors";

const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe("authErrorKey", () => {
  it.each([
    ["auth/invalid-credential", "wrongCredentials", /email or password is wrong/i],
    ["auth/wrong-password", "wrongCredentials", /email or password is wrong/i],
    ["auth/user-not-found", "wrongCredentials", /email or password is wrong/i],
    ["auth/email-already-in-use", "emailInUse", /already has an account/i],
    ["auth/weak-password", "weakPassword", /at least 6/i],
    ["auth/invalid-email", "invalidEmail", /doesn't look right/i],
    ["auth/too-many-requests", "tooManyRequests", /too many attempts/i],
    ["auth/network-request-failed", "network", /check your connection/i],
    ["auth/popup-closed-by-user", "popupClosed", /window was closed/i],
    ["auth/popup-blocked", "popupBlocked", /allow pop-ups/i],
    ["auth/operation-not-allowed", "notEnabled", /isn't turned on/i],
  ] as const)("maps %s to %s", (code, key, english) => {
    expect(authErrorKey(firebaseError(code))).toBe(key);
    expect(en.errors[key]).toMatch(english);
  });

  it("has a Thai sentence for every key", () => {
    expect(th.errors.wrongCredentials).toBe("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    for (const key of Object.keys(en.errors) as (keyof typeof en.errors)[]) expect(th.errors[key]).toBeTruthy();
  });

  it("never leaks the raw Firebase string for unknown auth codes", () => {
    expect(authErrorKey(firebaseError("auth/some-new-code"))).toBe("failed");
  });

  it("hides plain Error text (it is English) and handles non-errors", () => {
    expect(authErrorKey(new Error("Sign-in isn't configured."))).toBe("unknown");
    expect(authErrorKey("boom")).toBe("unknown");
  });
});

describe("AuthFlowError", () => {
  it("carries the key, with the English sentence as its message for logs", () => {
    const err = toAuthFlowError(firebaseError("auth/popup-closed-by-user"));
    expect(err).toBeInstanceOf(AuthFlowError);
    expect(err).toMatchObject({ key: "popupClosed", dismissed: true });
    expect(err.message).toMatch(/window was closed/i);
    expect(toAuthFlowError(err)).toBe(err);
    expect(authErrorKey(new AuthFlowError("notConfigured"))).toBe("notConfigured");
  });
});

describe("isPopupDismissed", () => {
  it("is true only for the closed-window codes", () => {
    expect(isPopupDismissed(firebaseError("auth/popup-closed-by-user"))).toBe(true);
    expect(isPopupDismissed(firebaseError("auth/cancelled-popup-request"))).toBe(true);
    expect(isPopupDismissed(firebaseError("auth/operation-not-allowed"))).toBe(false);
    expect(isPopupDismissed(new Error("x"))).toBe(false);
  });
});
