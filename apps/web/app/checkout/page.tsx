import type { Metadata } from "next";
import { CheckoutView } from "@/components/cart/CheckoutView";
import { PageHeader } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <>
      <PageHeader title="Checkout" description="Review your cart, add shipping details and place the order." />
      <CheckoutView />
    </>
  );
}
