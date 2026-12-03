"use client";

import { Button, ButtonLink } from "@/components/ui/Button";
import { CloseButton, Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/Layout";
import { useCart } from "@/lib/cart-context";
import { baht, plural } from "@/lib/format";
import { useUI } from "@/lib/ui-context";
import { CartLines } from "./CartLines";
import { FreeShippingBar } from "./FreeShippingBar";
import { CartIcon } from "@/components/ui/icons";

export function CartDrawer() {
  const { cartOpen, setCartOpen } = useUI();
  const { lines, count, subtotal, shippingFee, total } = useCart();
  const close = () => setCartOpen(false);

  return (
    <Dialog open={cartOpen} onClose={close} label="Cart" side="right">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-ink-700 px-5 py-3">
          <h2 className="font-display text-xl font-bold">
            Your cart <span className="ml-1 font-mono text-sm font-normal text-steel-400">{plural(count, "item")}</span>
          </h2>
          <CloseButton onClick={close} label="Close cart" />
        </div>

        {lines.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<CartIcon size={26} />}
              title="Your cart is empty"
              action={
                <ButtonLink href="/shop" onClick={close}>
                  Browse parts
                </ButtonLink>
              }
            >
              Add parts from the shop and they will wait here.
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="border-b border-ink-700 px-5 py-4">
              <FreeShippingBar subtotal={subtotal} />
            </div>
            <div className="flex-1 overflow-y-auto px-5">
              <CartLines onNavigate={close} />
            </div>
            <div className="border-t border-ink-600 bg-ink-900 px-5 py-4">
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-steel-400">Subtotal</dt>
                  <dd className="font-mono text-steel-100">{baht(subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-steel-400">Shipping</dt>
                  <dd className="font-mono text-steel-100">{shippingFee === 0 ? "Free" : baht(shippingFee)}</dd>
                </div>
                <div className="flex justify-between border-t border-ink-600 pt-2 text-base">
                  <dt className="font-semibold text-steel-100">Total</dt>
                  <dd className="font-mono text-lg font-medium text-orange-300">{baht(total)}</dd>
                </div>
              </dl>
              <div className="mt-4 grid gap-2">
                <ButtonLink href="/checkout" size="lg" block onClick={close} data-autofocus>
                  Go to checkout
                </ButtonLink>
                <Button variant="ghost" onClick={close}>
                  Keep shopping
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
