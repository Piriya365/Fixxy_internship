import { getTranslations } from "next-intl/server";
import { BAYS_PER_SLOT, SERVICES } from "@fixxy/shared";
import { Container } from "@/components/ui/Layout";
import { Logo } from "@/components/ui/Logo";
import { Link } from "@/i18n/navigation";
import { SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "@/lib/config";
import { SERVICE_UI } from "@/lib/services-ui";

const POPULAR = ["tire", "brake", "engine", "steering"] as const;

const LINKS = [
  ["/about", "about"],
  ["/about#team", "team"],
  ["/shop", "shop"],
  ["/account", "account"],
] as const;

/** Laid out like the title block on a drawing: ruled cells, each with one fact. */
export async function Footer() {
  const t = await getTranslations("common.footer");
  const short = await getTranslations("common.serviceShort");
  const services = SERVICES.filter((s) => (POPULAR as readonly string[]).includes(s.slug));
  return (
    <footer className="mt-24 border-t border-ink-700 bg-ink-900">
      <Container className="py-12">
        <div className="grid border border-ink-600 md:grid-cols-12">
          <div className="border-b border-ink-600 p-6 md:col-span-4 md:border-b-0 md:border-r">
            <Logo size="lg" />
            <p className="mt-4 max-w-xs text-sm text-steel-300">{t("tagline")}</p>
            <p className="mt-6 text-sm text-steel-400">{t("supportLine")}</p>
            <a href={SUPPORT_PHONE_HREF} className="font-mono text-2xl font-medium text-steel-100 transition-colors hover:text-orange-300">
              {SUPPORT_PHONE}
            </a>
          </div>

          <div className="border-b border-ink-600 p-6 md:col-span-3 md:border-b-0 md:border-r">
            <h2 className="font-display text-lg font-semibold">{t("hours")}</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4 border-b border-ink-700 pb-2">
                <dt className="text-steel-400">{t("monSat")}</dt>
                <dd className="font-mono text-steel-100">09:00 - 18:00</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-ink-700 pb-2">
                <dt className="text-steel-400">{t("sunday")}</dt>
                <dd className="font-mono text-steel-100">{t("closed")}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-steel-400">{t("baysPerHour")}</dt>
                <dd className="font-mono text-steel-100">{BAYS_PER_SLOT}</dd>
              </div>
            </dl>
          </div>

          <nav aria-label={t("nav")} className="border-b border-ink-600 p-6 md:col-span-2 md:border-b-0 md:border-r">
            <h2 className="font-display text-lg font-semibold">{t("theShop")}</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {LINKS.map(([href, key]) => (
                <li key={href}>
                  <Link href={href} className="inline-block py-1 text-steel-300 transition-colors hover:text-orange-300">
                    {t(`links.${key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("popular")} className="p-6 md:col-span-3">
            <h2 className="font-display text-lg font-semibold">{t("popular")}</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {services.map((s) => (
                <li key={s.slug}>
                  <Link href={`/?service=${s.slug}#book`} className="inline-flex items-baseline gap-2 py-1 text-steel-300 transition-colors hover:text-orange-300">
                    {short(s.slug)}
                    <span className="font-mono text-xs text-steel-500">{SERVICE_UI[s.slug].code}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="mt-6 text-sm text-steel-400">{t("rights", { year: String(new Date().getFullYear()) })}</p>
      </Container>
    </footer>
  );
}
