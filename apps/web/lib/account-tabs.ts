export type AccountTab = "orders" | "appointments" | "profile";

/** Tab order. The labels are the `account.tabs.<id>` messages. */
export const ACCOUNT_TABS: { id: AccountTab }[] = [{ id: "orders" }, { id: "appointments" }, { id: "profile" }];

export function parseTab(value: string | undefined): AccountTab {
  return ACCOUNT_TABS.find((t) => t.id === value)?.id ?? "orders";
}
