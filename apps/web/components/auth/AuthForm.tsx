"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Layout";
import { authErrorKey, toAuthFlowError } from "@/lib/auth-errors";
import { useAuth } from "@/lib/auth-context";
import { safeNext } from "@/lib/safe-next";
import { useToast } from "@/lib/toast-context";
import { AuthNotConfigured } from "./RequireAuth";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const t = useTranslations("auth.form");
  const tError = useTranslations("auth.errors");
  const auth = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const destination = safeNext(next);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The person closed the Google window: a quiet hint, not an error. */
  const [hint, setHint] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (auth.status === "signed-in") router.replace(destination);
  }, [auth.status, destination, router]);

  const messageOf = (err: unknown) => tError(authErrorKey(err));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setHint(null);
    setResetSentTo(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await auth.signIn(email.trim(), password);
        toast(t("toastSignedIn"), "success");
      } else {
        await auth.signUp(email.trim(), password, fullName.trim());
        toast(t("toastWelcome"), "success");
      }
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(null);
    setHint(null);
    setResetSentTo(null);
    setGoogleBusy(true);
    try {
      await auth.signInWithGoogle();
      toast(t("toastGoogle"), "success");
    } catch (err) {
      const flow = toAuthFlowError(err);
      if (flow.dismissed) setHint(tError(flow.key));
      else setError(tError(flow.key));
    } finally {
      setGoogleBusy(false);
    }
  };

  const reset = async () => {
    setError(null);
    setHint(null);
    setResetSentTo(null);
    const address = email.trim();
    if (!address) {
      setError(t("enterEmailFirst"));
      return;
    }
    setResetBusy(true);
    try {
      await auth.resetPassword(address);
      setResetSentTo(address);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setResetBusy(false);
    }
  };

  const nextQuery = next ? `?next=${encodeURIComponent(destination)}` : "";

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
      <h1 className="font-display text-title font-bold">{mode === "login" ? t("loginTitle") : t("registerTitle")}</h1>
      <p className="mt-2 text-steel-300">
        {mode === "login" ? t("loginIntro") : t("registerIntro")}
      </p>

      <div className="mt-8">
        {!auth.configured ? (
          <AuthNotConfigured />
        ) : (
          <div className="space-y-6">
          <Button variant="secondary" size="lg" block loading={googleBusy} disabled={busy} onClick={google}>
            {t("google")}
          </Button>
          <div className="flex items-center gap-3 text-sm text-steel-400" aria-hidden="true">
            <span className="h-px flex-1 bg-ink-700" />
            {t("divider")}
            <span className="h-px flex-1 bg-ink-700" />
          </div>
          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <TextField
                label={t("fullName")}
                required
                minLength={2}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            )}
            <TextField
              label={t("email")}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              label={t("password")}
              type="password"
              required
              minLength={mode === "register" ? 6 : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              hint={mode === "register" ? t("passwordHint") : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {mode === "login" && (
              <p className="text-sm">
                <button
                  type="button"
                  onClick={reset}
                  disabled={resetBusy}
                  className="text-orange-300 underline underline-offset-2 hover:text-orange-400 disabled:text-steel-500"
                >
                  {resetBusy ? t("sendingReset") : t("forgot")}
                </button>
              </p>
            )}
            {resetSentTo && (
              <Notice tone="success" role="status" title={t("resetSentTitle")}>
                <p>
                  {t.rich("resetSent", {
                    email: resetSentTo,
                    addr: (chunks) => <span className="font-mono text-steel-100">{chunks}</span>,
                  })}
                </p>
              </Notice>
            )}
            {hint && (
              <Notice tone="info" role="status">
                {hint}
              </Notice>
            )}
            {error && (
              <Notice tone="error" role="alert">
                {error}
              </Notice>
            )}
            <Button type="submit" size="lg" block loading={busy} disabled={googleBusy}>
              {busy ? (mode === "login" ? t("signingIn") : t("creatingAccount")) : mode === "login" ? t("signIn") : t("createAccount")}
            </Button>
          </form>
          </div>
        )}
      </div>

      <p className="mt-8 text-sm text-steel-300">
        {mode === "login" ? t("newHere") : t("haveAccount")}{" "}
        <Link
          href={`${mode === "login" ? "/register" : "/login"}${nextQuery}`}
          className="font-medium text-orange-300 underline underline-offset-2 hover:text-orange-400"
        >
          {mode === "login" ? t("createAnAccount") : t("signIn")}
        </Link>
      </p>
    </div>
  );
}
