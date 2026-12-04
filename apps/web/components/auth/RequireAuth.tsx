"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useEffect, type ReactNode } from "react";
import { Button, ButtonLink, Spinner } from "@/components/ui/Button";
import { Container, Notice } from "@/components/ui/Layout";
import { useAuth } from "@/lib/auth-context";

export function AuthNotConfigured() {
  const t = useTranslations("auth.gate");
  return (
    <Notice tone="warn" title={t("notConfiguredTitle")}>
      <p>{t.rich("notConfigured", { code: (chunks) => <code className="font-mono text-steel-100">{chunks}</code> })}</p>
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
  const t = useTranslations("auth.gate");
  const auth = useAuth();
  const router = useRouter();
  // Without the locale ("/account"): the router adds it back, and safeNext expects it unprefixed.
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
          <Spinner /> {t("checkingSession")}
        </p>
      </Centered>
    );
  }

  if (auth.status === "signed-out") {
    return (
      <Centered>
        <Notice tone="info" title={t("signInTitle")}>
          <p>
            {t.rich("redirecting", {
              link: (chunks) => (
                <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="text-orange-300 underline underline-offset-2">
                  {chunks}
                </Link>
              ),
            })}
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
            <Spinner /> {t("checkingAccess")}
          </p>
        </Centered>
      );
    }
    if (auth.profileError) {
      return (
        <Centered>
          <Notice tone="error" title={t("accessErrorTitle")}>
            <p>{auth.profileError}</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => void auth.refreshProfile()}>
              {t("tryAgain")}
            </Button>
          </Notice>
        </Centered>
      );
    }
    if (!auth.isAdmin) {
      return (
        <Centered>
          <Notice tone="warn" title={t("adminsOnlyTitle")}>
            <p>{t("adminsOnly")}</p>
            <ButtonLink href="/" variant="secondary" size="sm" className="mt-3">
              {t("backHome")}
            </ButtonLink>
          </Notice>
        </Centered>
      );
    }
  }

  return <>{children}</>;
}
