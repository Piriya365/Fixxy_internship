import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthApi } from "@/lib/auth-context";
import { AuthFlowError } from "@/lib/auth-errors";
import { ToastProvider } from "@/lib/toast-context";
import { AuthForm } from "./AuthForm";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));

function makeAuth(over: Partial<AuthApi> = {}): AuthApi {
  return {
    configured: true,
    status: "signed-out",
    user: null,
    profile: null,
    profileError: null,
    isAdmin: false,
    signIn: vi.fn(async () => {}),
    signUp: vi.fn(async () => {}),
    signInWithGoogle: vi.fn(async () => {}),
    resetPassword: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    setProfile: vi.fn(),
    refreshProfile: vi.fn(async () => {}),
    ...over,
  };
}

function renderForm(mode: "login" | "register", auth: AuthApi, next?: string) {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AuthContext.Provider value={auth}>
        <AuthForm mode={mode} next={next} />
      </AuthContext.Provider>
    </ToastProvider>,
  );
  return user;
}

beforeEach(() => replace.mockReset());

describe("AuthForm", () => {
  it("shows the not-configured notice, with the Firebase variable names, when Firebase isn't set up", () => {
    renderForm("login", makeAuth({ configured: false }));
    expect(screen.getByText(/accounts aren't set up/i)).toBeInTheDocument();
    expect(screen.getByText("NEXT_PUBLIC_FIREBASE_*")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /google/i })).not.toBeInTheDocument();
  });

  it("registers with name, email and password", async () => {
    const auth = makeAuth();
    const user = renderForm("register", auth);
    await user.type(screen.getByLabelText(/^Full name/), "Somchai Jaidee");
    await user.type(screen.getByLabelText(/^Email/), "a@b.co");
    await user.type(screen.getByLabelText(/^Password/), "secret1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(auth.signUp).toHaveBeenCalledWith("a@b.co", "secret1", "Somchai Jaidee");
  });

  it("shows a friendly inline error when sign-in fails", async () => {
    const auth = makeAuth({ signIn: vi.fn().mockRejectedValue(new AuthFlowError("Email or password is wrong.")) });
    const user = renderForm("login", auth);
    await user.type(screen.getByLabelText(/^Email/), "a@b.co");
    await user.type(screen.getByLabelText(/^Password/), "nope");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is wrong.");
  });

  it("Continue with Google signs in through the popup", async () => {
    const auth = makeAuth();
    const user = renderForm("login", auth);
    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(auth.signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it("a closed Google window shows a quiet note, not an error", async () => {
    const auth = makeAuth({ signInWithGoogle: vi.fn().mockRejectedValue(new AuthFlowError("The Google window was closed before sign-in finished. Try again when you're ready.", true)) });
    const user = renderForm("login", auth);
    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/window was closed/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains when the Google provider is switched off", async () => {
    const auth = makeAuth({ signInWithGoogle: vi.fn().mockRejectedValue(new AuthFlowError("This sign-in method isn't turned on yet. Ask the shop to enable it in Firebase.")) });
    const user = renderForm("login", auth);
    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/isn't turned on yet/i);
  });

  it("Forgot password sends the reset link and confirms inline", async () => {
    const auth = makeAuth();
    const user = renderForm("login", auth);
    await user.type(screen.getByLabelText(/^Email/), "a@b.co");
    await user.click(screen.getByRole("button", { name: "Forgot password?" }));
    expect(auth.resetPassword).toHaveBeenCalledWith("a@b.co");
    expect(await screen.findByRole("status")).toHaveTextContent(/reset link sent/i);
  });

  it("Forgot password asks for the email first", async () => {
    const auth = makeAuth();
    const user = renderForm("login", auth);
    await user.click(screen.getByRole("button", { name: "Forgot password?" }));
    expect(auth.resetPassword).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent(/enter your email/i);
  });

  it("has no forgot-password link on the register form", () => {
    renderForm("register", makeAuth());
    expect(screen.queryByRole("button", { name: "Forgot password?" })).not.toBeInTheDocument();
  });

  it("redirects a signed-in visitor to a safe destination only", () => {
    renderForm("login", makeAuth({ status: "signed-in" }), "//evil.com");
    expect(replace).toHaveBeenCalledWith("/");
    replace.mockReset();
    renderForm("login", makeAuth({ status: "signed-in" }), "/account?tab=orders");
    expect(replace).toHaveBeenCalledWith("/account?tab=orders");
  });
});
