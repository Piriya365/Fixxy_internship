import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminView } from "@/components/admin/AdminView";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.meta");
  return { title: t("title") };
}

export default function AdminPage() {
  return <AdminView />;
}
