import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Layout";

export default async function NotFound() {
  const t = await getTranslations("common.notFound");
  return (
    <Container className="py-24">
      <p className="font-mono text-sm text-steel-400">{t("code")}</p>
      <h1 className="mt-2 font-display text-display font-bold">{t("title")}</h1>
      <p className="mt-4 max-w-md text-steel-300">{t("body")}</p>
      <div className="mt-8 flex gap-3">
        <ButtonLink href="/">{t("home")}</ButtonLink>
        <ButtonLink href="/shop" variant="secondary">
          {t("browse")}
        </ButtonLink>
      </div>
    </Container>
  );
}
