import { render, type RenderOptions } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { SHOP_TIMEZONE } from "@fixxy/shared";
import { MESSAGES } from "@/i18n/messages";
import type { Locale } from "@/i18n/routing";

/** Wraps UI in the translation provider. English by default, so existing English assertions hold. */
export function IntlWrapper({ children, locale = "en" }: { children: ReactNode; locale?: Locale }) {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
      timeZone={SHOP_TIMEZONE}
      onError={(error) => {
        // A missing or broken message fails the test instead of rendering the key.
        throw error;
      }}
    >
      {children}
    </NextIntlClientProvider>
  );
}

export function renderWithIntl(ui: ReactElement, { locale = "en", ...options }: RenderOptions & { locale?: Locale } = {}) {
  return render(ui, { wrapper: ({ children }) => <IntlWrapper locale={locale}>{children}</IntlWrapper>, ...options });
}
