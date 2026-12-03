"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button, ButtonLink, Spinner } from "@/components/ui/Button";
import { Container, Notice } from "@/components/ui/Layout";
import { useAuth } from "@/lib/auth-context";

export function AuthNotConfigured() {
  return (
    <Notice tone="warn" title="Accounts aren't set up on this site yet">
      <p>
        You can still browse the shop and check booking times. To turn on sign-in, add the{" "}
        <code className="font-mono text-steel-100">NEXT_PUBLIC_FIREBASE_*</code> values (API key, auth domain, project ID and app ID) to the web app's environment and restart it.
      </p>
    </Notice>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <Container className="max-w-2xl py-16">{children}</Container>;
}

/**
 * Client-side gate for /account and /admin. The API enforces access for real; this only decides what
 * to show: a prompt, a spinner, or the page.
 */
export function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.configured && auth.status === "signed-out") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [auth.configured, auth.status, pathname, router]);

  if (!auth.configured) {
    return (
      <Centered>
        <AuthNotConfigured />
      </Centered>
    );
  }

  if (auth.status === "loading") {
    return (
      <Centered>
        <p className="flex items-center gap-3 text-steel-300" role="status">
          <Spinner /> Checking your session
        </p>
      </Centered>
    );
  }

  if (auth.status === "signed-out") {
    return (
      <Centered>
        <Notice tone="info" title="Sign in to continue">
          <p>
            Taking you to the sign-in page.{" "}
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="text-orange-300 underline underline-offset-2">
              Go there now
            </Link>
            .
          </p>
        </Notice>
      </Centered>
    );
  }

  if (admin) {
    if (!auth.profile && !auth.profileError) {
      return (
        <Centered>
          <p className="flex items-center gap-3 text-steel-300" role="status">
            <Spinner /> Checking your access
          </p>
        </Centered>
      );
    }
    if (auth.profileError) {
      return (
        <Centered>
          <Notice tone="error" title="Couldn't check your access">
            <p>{auth.profileError}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => void auth.refreshProfile()}>
              Try again
            </Button>
          </Notice>
        </Centered>
      );
    }
    if (!auth.isAdmin) {
      return (
        <Centered>
          <Notice tone="warn" title="Admins only">
            <p>This area is for FIXXY staff. If you should have access, ask an admin to change your role.</p>
            <ButtonLink href="/" variant="secondary" size="sm" className="mt-3">
              Back to home
            </ButtonLink>
          </Notice>
        </Centered>
      );
    }
  }

  return <>{children}</>;
}
