import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Layout";
import { Bone, LoadingRegion } from "@/components/ui/Skeleton";

export default async function ProductLoading() {
  const t = await getTranslations("common.loading");
  return (
    <LoadingRegion label={t("part")}>
      <Container className="py-8 sm:py-12">
        <Bone className="mb-6 h-4 w-56" />
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <Bone className="aspect-square border border-ink-600 bg-ink-900" />
          <div>
            <Bone className="h-4 w-40" />
            <Bone className="mt-3 h-9 w-3/4" />
            <Bone className="mt-4 h-6 w-28" />
            <Bone className="mt-6 h-9 w-36" />
            <Bone className="mt-6 h-4 w-full max-w-prose" />
            <Bone className="mt-2 h-4 w-5/6 max-w-prose" />
            <Bone className="mt-8 h-12 w-full max-w-sm" />
          </div>
        </div>
      </Container>
    </LoadingRegion>
  );
}
