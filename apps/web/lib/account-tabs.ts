export type AccountTab = "orders" | "appointments" | "profile";

export const ACCOUNT_TABS: { id: AccountTab; label: string }[] = [
  { id: "orders", label: "Orders" },
  { id: "appointments", label: "Appointments" },
  { id: "profile", label: "Profile" },
];

export function parseTab(value: string | undefined): AccountTab {
  return ACCOUNT_TABS.find((t) => t.id === value)?.id ?? "orders";
}
