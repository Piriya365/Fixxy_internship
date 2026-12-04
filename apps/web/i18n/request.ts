import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { SHOP_TIMEZONE } from "@fixxy/shared";
import { MESSAGES } from "./messages";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale: requested }) => {
  const candidate = requested ?? (await rootLocale());
  const locale = hasLocale(routing.locales, candidate) ? candidate : routing.defaultLocale;
  return { locale, messages: MESSAGES[locale], timeZone: SHOP_TIMEZONE };
});
