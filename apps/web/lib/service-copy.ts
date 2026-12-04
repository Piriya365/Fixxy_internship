import { SERVICES, type ServiceInfo, type ServiceSlug } from "@fixxy/shared";
import { useTranslations } from "next-intl";

/** The customer-facing text of a service, in the current language. Non-text fields stay in @fixxy/shared. */
export interface ServiceCopy {
  title: string;
  description: string;
  symptoms: string;
  included: string[];
  priceRange: string;
  duration: string;
}

export type ServicesT = (key: string) => string;

/** Build from a `services` translator: useTranslations("services") or await getTranslations("services"). */
export function serviceCopy(t: ServicesT, slug: ServiceSlug): ServiceCopy {
  const service: ServiceInfo = SERVICES.find((s) => s.slug === slug)!;
  return {
    title: t(`${slug}.title`),
    description: t(`${slug}.description`),
    symptoms: t(`${slug}.symptoms`),
    included: service.included.map((_, i) => t(`${slug}.included.${i}`)),
    priceRange: t(`${slug}.priceRange`),
    duration: t(`${slug}.duration`),
  };
}

/** Client components: `const copy = useServiceCopy(); copy("brake").title`. */
export function useServiceCopy(): (slug: ServiceSlug) => ServiceCopy {
  const t = useTranslations("services") as unknown as ServicesT;
  return (slug) => serviceCopy(t, slug);
}
