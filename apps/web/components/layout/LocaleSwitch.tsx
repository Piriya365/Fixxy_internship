"use client";

import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

const LABEL: Record<Locale, { short: string; name: string }> = {
  en: { short: "EN", name: "English" },
  th: { short: "ไทย", name: "ภาษาไทย" },
};

/** Remembers the choice so unprefixed links (and the next visit to /) open in the same language. */
function remember(locale: Locale) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

/**
 * EN | ไทย. Real links to the same page in the other language (crawlable, work without JS); the
 * current language is marked with aria-current. Each label carries its own `lang`.
 */
export function LocaleSwitch({ className }: { className?: string }) {
  // Search params need a Suspense boundary on static pages; until they resolve, link without them.
  return (
    <Suspense fallback={<Switch className={className} search="" />}>
      <WithSearch className={className} />
    </Suspense>
  );
}

function WithSearch({ className }: { className?: string }) {
  return <Switch className={className} search={useSearchParams().toString()} />;
}

function Switch({ className, search }: { className?: string; search: string }) {
  const current = useLocale();
  const pathname = usePathname();
  const href = search ? `${pathname}?${search}` : pathname;

  return (
    <nav aria-label="Language / ภาษา" className={cn("flex items-center border border-ink-600 font-mono text-xs", className)}>
      {routing.locales.map((locale) => {
        const active = locale === current;
        return (
          <Link
            key={locale}
            href={href}
            locale={locale}
            lang={locale}
            hrefLang={locale}
            aria-current={active ? "true" : undefined}
            aria-label={LABEL[locale].name}
            onClick={() => remember(locale)}
            className={cn(
              "grid h-8 min-w-9 place-items-center px-2 transition-colors",
              active ? "bg-ink-700 text-steel-100" : "text-steel-400 hover:text-orange-300",
            )}
          >
            {LABEL[locale].short}
          </Link>
        );
      })}
    </nav>
  );
}
