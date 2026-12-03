"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Layout";
import { AuthFlowError, authErrorMessage, toAuthFlowError } from "@/lib/auth-errors";
import { useAuth } from "@/lib/auth-context";
import { safeNext } from "@/lib/safe-next";
import { useToast } from "@/lib/toast-context";
import { AuthNotConfigured } from "./RequireAuth";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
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

  const messageOf = (err: unknown) => (err instanceof AuthFlowError ? err.message : authErrorMessage(err));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setHint(null);
    setResetSentTo(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await auth.signIn(email.trim(), password);
        toast("Signed in.", "success");
      } else {
        await auth.signUp(email.trim(), password, fullName.trim());
        toast("Welcome to FIXXY. Your account is ready.", "success");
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
      toast("Signed in with Google.", "success");
    } catch (err) {
      const flow = toAuthFlowError(err);
      if (flow.dismissed) setHint(flow.message);
      else setError(flow.message);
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
      setError("Enter your email above, then choose Forgot password.");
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
      <h1 className="font-display text-title font-bold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-2 text-steel-300">
        {mode === "login"
          ? "Sign in to book services, track orders and manage your appointments."
          : "One account for booking services and ordering parts."}
      </p>

      <div className="mt-8">
        {!auth.configured ? (
          <AuthNotConfigured />
        ) : (
          <div className="space-y-6">
          <Button variant="secondary" size="lg" block loading={googleBusy} disabled={busy} onClick={google}>
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-sm text-steel-400" aria-hidden="true">
            <span className="h-px flex-1 bg-ink-700" />
            or use your email
            <span className="h-px flex-1 bg-ink-700" />
          </div>
          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <TextField
                label="Full name"
                required
                minLength={2}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            )}
            <TextField
              label="Email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              label="Password"
              type="password"
              required
              minLength={mode === "register" ? 6 : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              hint={mode === "register" ? "At least 6 characters." : undefined}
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
                  {resetBusy ? "Sending reset link" : "Forgot password?"}
                </button>
              </p>
            )}
            {resetSentTo && (
              <Notice tone="success" role="status" title="Reset link sent">
                <p>
                  If <span className="font-mono text-steel-100">{resetSentTo}</span> has an account, a link to choose a new password is on its way. Check spam too.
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
              {busy ? (mode === "login" ? "Signing in" : "Creating account") : mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>
          </div>
        )}
      </div>

      <p className="mt-8 text-sm text-steel-300">
        {mode === "login" ? "New to FIXXY? " : "Already have an account? "}
        <Link
          href={`${mode === "login" ? "/register" : "/login"}${nextQuery}`}
          className="font-medium text-orange-300 underline underline-offset-2 hover:text-orange-400"
        >
          {mode === "login" ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </div>
  );
}
