import type { Metadata } from "next";
import { AccountView } from "@/components/account/AccountView";
import { parseTab } from "@/lib/account-tabs";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams;
  return <AccountView initialTab={parseTab(Array.isArray(tab) ? tab[0] : tab)} />;
}
