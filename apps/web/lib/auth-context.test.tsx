import { act, render, screen, waitFor } from "@testing-library/react";
import type { Profile } from "@fixxy/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A tiny stand-in for the Firebase SDK: tests drive sign-in state through `emit`.
const fb = vi.hoisted(() => {
  type Listener = (user: unknown) => void;
  const state = {
    listener: null as Listener | null,
    currentUser: null as null | { uid: string; email: string; getIdToken: () => Promise<string> },
  };
  return {
    state,
    emit(user: typeof state.currentUser) {
      state.currentUser = user;
      state.listener?.(user);
    },
    onIdTokenChanged: vi.fn((_auth: unknown, cb: Listener) => {
      state.listener = cb;
      return () => {
        state.listener = null;
      };
    }),
    createUserWithEmailAndPassword: vi.fn(),
    updateProfile: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    signInWithPopup: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
    signOut: vi.fn(),
  };
});

vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {},
  onIdTokenChanged: fb.onIdTokenChanged,
  createUserWithEmailAndPassword: fb.createUserWithEmailAndPassword,
  updateProfile: fb.updateProfile,
  signInWithEmailAndPassword: fb.signInWithEmailAndPassword,
  signInWithPopup: fb.signInWithPopup,
  sendPasswordResetEmail: fb.sendPasswordResetEmail,
  signOut: fb.signOut,
}));

vi.mock("./firebase", () => ({
  getFirebaseAuth: () => ({
    get currentUser() {
      return fb.state.currentUser;
    },
  }),
}));

import { AuthProvider, useAuth, type AuthApi } from "./auth-context";
import { IntlWrapper } from "@/test/intl";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fetchMock = vi.fn();
const profile = (over: Partial<Profile> = {}): Profile => ({
  id: "AbC123xyz",
  email: "a@b.co",
  fullName: "Somchai",
  phone: null,
  role: "customer",
  createdAt: "2026-01-01T00:00:00Z",
  ...over,
});
const firebaseError = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code });
const calls = (method: string) => fetchMock.mock.calls.filter(([, init]) => ((init as RequestInit | undefined)?.method ?? "GET") === method);

let auth: AuthApi;
function Probe() {
  auth = useAuth();
  return <p data-testid="state">{auth.status}</p>;
}
const mount = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
    { wrapper: IntlWrapper },
  );
const signedInUser = (token = "id-token-1") => ({ uid: "AbC123xyz", email: "a@b.co", getIdToken: vi.fn(async () => token) });

beforeEach(() => {
  vi.clearAllMocks();
  fb.state.listener = null;
  fb.state.currentUser = null;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("AuthProvider with Firebase", () => {
  it("sends the Firebase ID token as the Bearer token and loads the role from GET /me", async () => {
    fetchMock.mockResolvedValue(json(profile({ role: "admin" })));
    mount();
    expect(screen.getByTestId("state")).toHaveTextContent("loading");
    act(() => fb.emit(signedInUser("fresh-id-token")));
    await waitFor(() => expect(auth.isAdmin).toBe(true));
    const [url, init] = calls("GET")[0]!;
    expect(new URL(String(url)).pathname.endsWith("/me")).toBe(true);
    expect(new Headers((init as RequestInit).headers).get("Authorization")).toBe("Bearer fresh-id-token");
    expect(auth.user).toEqual({ id: "AbC123xyz", email: "a@b.co" });
  });

  it("asks the SDK for the token on every call, so refreshed tokens are used", async () => {
    fetchMock.mockResolvedValue(json(profile()));
    mount();
    const user = signedInUser("t1");
    act(() => fb.emit(user));
    await waitFor(() => expect(auth.profile).not.toBeNull());
    user.getIdToken.mockResolvedValue("t2");
    await act(async () => {
      await auth.refreshProfile();
    });
    const last = calls("GET").at(-1)!;
    expect(new Headers((last[1] as RequestInit).headers).get("Authorization")).toBe("Bearer t2");
  });

  it("goes back to signed-out when Firebase reports no user", async () => {
    fetchMock.mockResolvedValue(json(profile()));
    mount();
    act(() => fb.emit(signedInUser()));
    await waitFor(() => expect(auth.status).toBe("signed-in"));
    act(() => fb.emit(null));
    await waitFor(() => expect(auth.status).toBe("signed-out"));
    expect(auth.profile).toBeNull();
  });

  it("signUp creates the account, sets the display name, then stores the name with PATCH /me", async () => {
    const created = signedInUser();
    fb.createUserWithEmailAndPassword.mockImplementation(async () => {
      fb.emit(created); // Firebase signs the new user in straight away
      return { user: created };
    });
    fb.updateProfile.mockResolvedValue(undefined);
    let stored = "";
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") stored = JSON.parse(init.body as string).fullName;
      return json(profile({ fullName: stored }));
    });
    mount();
    await act(async () => {
      await auth.signUp("a@b.co", "secret1", "Somchai Jaidee");
    });
    expect(fb.createUserWithEmailAndPassword).toHaveBeenCalledWith(expect.anything(), "a@b.co", "secret1");
    expect(fb.updateProfile).toHaveBeenCalledWith(created, { displayName: "Somchai Jaidee" });
    const patches = calls("PATCH");
    expect(patches).toHaveLength(1);
    expect(JSON.parse((patches[0]![1] as RequestInit).body as string)).toEqual({ fullName: "Somchai Jaidee" });
    // Whichever of PATCH or a later GET /me lands last, the profile carries the stored name.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(auth.profile?.fullName).toBe("Somchai Jaidee");
  });

  it("signUp still succeeds when storing the name fails; the profile is loaded instead", async () => {
    const created = signedInUser();
    fb.createUserWithEmailAndPassword.mockImplementation(async () => {
      fb.emit(created);
      return { user: created };
    });
    fb.updateProfile.mockResolvedValue(undefined);
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === "PATCH" ? json({ statusCode: 500, message: "boom" }, 500) : json(profile()),
    );
    mount();
    await act(async () => {
      await auth.signUp("a@b.co", "secret1", "Somchai");
    });
    await waitFor(() => expect(auth.profile).not.toBeNull());
  });

  it("signUp turns Firebase codes into friendly messages", async () => {
    fb.createUserWithEmailAndPassword.mockRejectedValue(firebaseError("auth/email-already-in-use"));
    mount();
    await expect(auth.signUp("a@b.co", "secret1", "S")).rejects.toThrow(/already has an account/i);
  });

  it("signIn maps wrong credentials", async () => {
    fb.signInWithEmailAndPassword.mockRejectedValue(firebaseError("auth/invalid-credential"));
    mount();
    await expect(auth.signIn("a@b.co", "nope")).rejects.toThrow(/email or password is wrong/i);
  });

  it("Google: a closed popup is flagged as dismissed, with a friendly message", async () => {
    fb.signInWithPopup.mockRejectedValue(firebaseError("auth/popup-closed-by-user"));
    mount();
    await expect(auth.signInWithGoogle()).rejects.toMatchObject({ dismissed: true, message: expect.stringMatching(/window was closed/i) });
  });

  it("Google: operation-not-allowed explains that the provider is off", async () => {
    fb.signInWithPopup.mockRejectedValue(firebaseError("auth/operation-not-allowed"));
    mount();
    await expect(auth.signInWithGoogle()).rejects.toMatchObject({ dismissed: false, message: expect.stringMatching(/isn't turned on/i) });
  });

  it("resetPassword sends the email through Firebase", async () => {
    fb.sendPasswordResetEmail.mockResolvedValue(undefined);
    mount();
    await auth.resetPassword("a@b.co");
    expect(fb.sendPasswordResetEmail).toHaveBeenCalledWith(expect.anything(), "a@b.co");
  });
});
