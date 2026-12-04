import { getTranslations } from "next-intl/server";
import { FREE_SHIPPING_THRESHOLD } from "@fixxy/shared";
import { Container, PageHeader } from "@/components/ui/Layout";
import { Bone, LoadingRegion } from "@/components/ui/Skeleton";
import { baht } from "@/lib/format";

/** The shop's frame appears straight away; the catalogue fills in when the server has it. */
export default async function ShopLoading() {
  const t = await getTranslations("common.loading");
  return (
    <LoadingRegion label={t("parts")}>
      <PageHeader title={t("shopTitle")} description={t("shopDescription", { amount: baht(FREE_SHIPPING_THRESHOLD) })} />
      <Container className="space-y-6 py-8 sm:py-10">
        <Bone className="h-11" />
        <ul className="grid grid-cols-2 gap-px border border-ink-600 bg-ink-600 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="flex flex-col bg-ink-950">
              <Bone className="aspect-square animate-none bg-ink-900" />
              <div className="space-y-2 p-3.5 sm:p-4">
                <Bone className="h-3.5 w-1/3" />
                <Bone className="h-5 w-2/3" />
                <Bone className="h-5 w-1/4" />
                <Bone className="mt-3 h-9" />
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </LoadingRegion>
  );
}
