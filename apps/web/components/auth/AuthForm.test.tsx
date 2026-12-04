import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthApi } from "@/lib/auth-context";
import { AuthFlowError } from "@/lib/auth-errors";
import { ToastProvider } from "@/lib/toast-context";
import type { Locale } from "@/i18n/routing";
import { renderWithIntl } from "@/test/intl";
import { AuthForm } from "./AuthForm";

const replace = vi.fn();
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/en/login",
}));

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

function renderForm(mode: "login" | "register", auth: AuthApi, next?: string, locale: Locale = "en") {
  const user = userEvent.setup();
  renderWithIntl(
    <ToastProvider>
      <AuthContext.Provider value={auth}>
        <AuthForm mode={mode} next={next} />
      </AuthContext.Provider>
    </ToastProvider>,
    { locale },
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
    const auth = makeAuth({ signIn: vi.fn().mockRejectedValue(new AuthFlowError("wrongCredentials")) });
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
    const auth = makeAuth({ signInWithGoogle: vi.fn().mockRejectedValue(new AuthFlowError("popupClosed", true)) });
    const user = renderForm("login", auth);
    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/window was closed/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains when the Google provider is switched off", async () => {
    const auth = makeAuth({ signInWithGoogle: vi.fn().mockRejectedValue(new AuthFlowError("notEnabled")) });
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

  it("redirects a signed-in visitor to a safe destination only, in the current language", () => {
    renderForm("login", makeAuth({ status: "signed-in" }), "//evil.com");
    expect(replace).toHaveBeenCalledWith("/en");
    replace.mockReset();
    renderForm("login", makeAuth({ status: "signed-in" }), "/account?tab=orders");
    expect(replace).toHaveBeenCalledWith("/en/account?tab=orders");
  });

  it("never doubles the locale when next already carries one", () => {
    renderForm("login", makeAuth({ status: "signed-in" }), "/en/account", "th");
    expect(replace).toHaveBeenCalledWith("/th/account");
  });

  it("links to register with an unprefixed next", () => {
    renderForm("login", makeAuth(), "/th/checkout");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/en/register?next=%2Fcheckout");
  });

  it("speaks Thai, including the translated Firebase error", async () => {
    const auth = makeAuth({ signIn: vi.fn().mockRejectedValue(new AuthFlowError("wrongCredentials")) });
    const user = renderForm("login", auth, undefined, "th");
    expect(screen.getByRole("heading", { name: "ยินดีต้อนรับกลับมา" })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^อีเมล/), "a@b.co");
    await user.type(screen.getByLabelText(/^รหัสผ่าน/), "nope");
    await user.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  });

  it("shows the not-configured notice in Thai, keeping the variable names", () => {
    renderForm("login", makeAuth({ configured: false }), undefined, "th");
    expect(screen.getByText("เว็บไซต์นี้ยังไม่ได้เปิดระบบบัญชีผู้ใช้")).toBeInTheDocument();
    expect(screen.getByText("NEXT_PUBLIC_FIREBASE_*")).toBeInTheDocument();
  });
});
