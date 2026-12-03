import { describe, expect, it } from "vitest";
import { authErrorMessage, isPopupDismissed } from "./auth-errors";

const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code });

describe("authErrorMessage", () => {
  it.each([
    ["auth/invalid-credential", /email or password is wrong/i],
    ["auth/wrong-password", /email or password is wrong/i],
    ["auth/user-not-found", /email or password is wrong/i],
    ["auth/email-already-in-use", /already has an account/i],
    ["auth/weak-password", /at least 6/i],
    ["auth/invalid-email", /doesn't look right/i],
    ["auth/too-many-requests", /too many attempts/i],
    ["auth/network-request-failed", /check your connection/i],
    ["auth/popup-closed-by-user", /window was closed/i],
    ["auth/popup-blocked", /allow pop-ups/i],
    ["auth/operation-not-allowed", /isn't turned on/i],
  ])("maps %s", (code, expected) => {
    expect(authErrorMessage(firebaseError(code))).toMatch(expected);
  });

  it("never leaks the raw Firebase string for unknown auth codes", () => {
    const message = authErrorMessage(firebaseError("auth/some-new-code"));
    expect(message).not.toMatch(/Firebase:|auth\//);
  });

  it("passes plain Error messages through and handles non-errors", () => {
    expect(authErrorMessage(new Error("Sign-in isn't configured."))).toBe("Sign-in isn't configured.");
    expect(authErrorMessage("boom")).toMatch(/something went wrong/i);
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
