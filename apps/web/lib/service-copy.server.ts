import type { ServiceSlug } from "@fixxy/shared";
import { getTranslations } from "next-intl/server";
import { serviceCopy, type ServiceCopy, type ServicesT } from "./service-copy";

/** Server components: `const copy = await getServiceCopy(); copy("brake").title`. */
export async function getServiceCopy(): Promise<(slug: ServiceSlug) => ServiceCopy> {
  const t = (await getTranslations("services")) as unknown as ServicesT;
  return (slug) => serviceCopy(t, slug);
}
