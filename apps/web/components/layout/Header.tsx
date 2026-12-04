"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CloseButton, Dialog } from "@/components/ui/Dialog";
import { CartIcon, MenuIcon, SearchIcon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/Logo";
import { LocaleSwitch } from "./LocaleSwitch";
import { ThemeToggle } from "./ThemeToggle";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { cn } from "@/lib/cn";
import { useToast } from "@/lib/toast-context";
import { useUI } from "@/lib/ui-context";

const NAV = [
  { href: "/", key: "home" },
  { href: "/shop", key: "shop" },
  { href: "/about", key: "about" },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const t = useTranslations("common.header");
  const pathname = usePathname();
  const { count, hydrated } = useCart();
  const { setCartOpen, setPaletteOpen, startBooking } = useUI();
  const { status, isAdmin, signOut } = useAuth();
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    toast(t("signedOut"), "info");
  };

  const cartLabel = hydrated && count > 0 ? t("openCartCount", { count }) : t("openCart");

  return (
    <header className="sticky top-0 z-40 border-b border-ink-700 bg-ink-950/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav aria-label={t("mainNav")} className="ml-6 hidden items-stretch self-stretch md:flex">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center px-3.5 font-display text-[0.9375rem] font-medium transition-colors",
                  active ? "text-steel-100" : "text-steel-400 hover:text-steel-100",
                )}
              >
                {t(`nav.${item.key}`)}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-3.5 bottom-0 h-0.5 origin-left bg-orange-500 transition-transform duration-200",
                    active ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-10 items-center gap-2 border border-ink-600 px-3 text-sm text-steel-400 transition-colors hover:border-steel-400 hover:text-steel-100"
            aria-label={t("searchLabel")}
            aria-keyshortcuts="Control+K Meta+K"
          >
            <SearchIcon width={16} height={16} />
            <span className="hidden lg:inline">{t("search")}</span>
            <kbd className="hidden border border-ink-600 px-1.5 py-0.5 font-mono text-xs text-steel-300 lg:inline">Ctrl K</kbd>
          </button>

          <LocaleSwitch className="hidden sm:flex" />
          <ThemeToggle />

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={cartLabel}
            className="relative grid size-10 place-items-center text-steel-200 transition-colors hover:text-orange-300"
          >
            <CartIcon />
            {hydrated && count > 0 && (
              <span
                aria-hidden
                className="absolute right-0 top-0.5 min-w-[1.125rem] bg-orange-500 px-1 text-center font-mono text-[0.6875rem] font-medium leading-[1.125rem] text-on-accent"
              >
                {count}
              </span>
            )}
          </button>

          <div className="hidden items-center gap-1 md:flex">
            {status === "signed-in" ? (
              <>
                {isAdmin && (
                  <Link href="/admin" className="px-2.5 py-2 text-sm text-steel-300 transition-colors hover:text-orange-300">
                    {t("admin")}
                  </Link>
                )}
                <Link href="/account" className="px-2.5 py-2 text-sm text-steel-300 transition-colors hover:text-orange-300">
                  {t("account")}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-2.5 py-2 text-sm text-steel-400 transition-colors hover:text-steel-100"
                >
                  {t("signOut")}
                </button>
              </>
            ) : (
              <Link href="/login" className="px-2.5 py-2 text-sm text-steel-300 transition-colors hover:text-orange-300">
                {t("signIn")}
              </Link>
            )}
            <Button size="sm" onClick={() => startBooking()} className="ml-1">
              {t("bookService")}
            </Button>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t("openMenu")}
            className="grid size-10 place-items-center text-steel-200 md:hidden"
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} label={t("menu")} side="right">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-ink-700 px-4 py-3">
            <span className="font-display text-lg font-semibold text-steel-100">{t("menu")}</span>
            <CloseButton onClick={() => setMenuOpen(false)} label={t("closeMenu")} />
          </div>
          <nav aria-label={t("mobileNav")} className="flex flex-col px-4 py-3">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                className={cn(
                  "border-b border-ink-700 py-4 font-display text-2xl font-semibold",
                  isActive(pathname, item.href) ? "text-orange-400" : "text-steel-100",
                )}
              >
                {t(`nav.${item.key}`)}
              </Link>
            ))}
            {status === "signed-in" ? (
              <>
                {isAdmin && (
                  <Link href="/admin" onClick={() => setMenuOpen(false)} className="border-b border-ink-700 py-4 font-display text-2xl font-semibold text-steel-100">
                    {t("admin")}
                  </Link>
                )}
                <Link href="/account" onClick={() => setMenuOpen(false)} className="border-b border-ink-700 py-4 font-display text-2xl font-semibold text-steel-100">
                  {t("account")}
                </Link>
              </>
            ) : (
              <Link href="/login" onClick={() => setMenuOpen(false)} className="border-b border-ink-700 py-4 font-display text-2xl font-semibold text-steel-100">
                {t("signIn")}
              </Link>
            )}
          </nav>
          <div className="mt-auto flex flex-col gap-3 p-4">
            <LocaleSwitch className="self-start" />
            <Button
              block
              onClick={() => {
                setMenuOpen(false);
                startBooking();
              }}
            >
              {t("bookService")}
            </Button>
            {status === "signed-in" && (
              <Button variant="secondary" block onClick={handleSignOut}>
                {t("signOut")}
              </Button>
            )}
            <ButtonLink href="/shop" variant="secondary" block onClick={() => setMenuOpen(false)}>
              {t("browseParts")}
            </ButtonLink>
          </div>
        </div>
      </Dialog>
    </header>
  );
}
