import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CheckoutView } from "@/components/cart/CheckoutView";
import { PageHeader } from "@/components/ui/Layout";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cart.checkout");
  return { title: t("metaTitle") };
}

export default async function CheckoutPage() {
  const t = await getTranslations("cart.checkout");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <CheckoutView />
    </>
  );
}
