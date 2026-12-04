"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { PAYMENT_METHODS, type Order, type PaymentMethod } from "@fixxy/shared";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Container, EmptyState, Notice } from "@/components/ui/Layout";
import { Stamp } from "@/components/ui/Stamp";
import { CartIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { api, isApiError } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { useAuth } from "@/lib/auth-context";
import { cartTotal, toOrderItems } from "@/lib/cart";
import { useCart } from "@/lib/cart-context";
import { cn } from "@/lib/cn";
import { baht } from "@/lib/format";
import { ORDER_TONE } from "@/lib/status";
import { useToast } from "@/lib/toast-context";
import { isValidPhone } from "@/lib/validation";
import { CartLines } from "./CartLines";
import { useCartRefresh } from "./useCartRefresh";
import { FreeShippingBar } from "./FreeShippingBar";

function Receipt({ order }: { order: Order }) {
  const t = useTranslations("cart.receipt");
  const tSum = useTranslations("cart.summary");
  const tStatus = useTranslations("status");
  return (
    <div className="mx-auto max-w-lg">
      <article aria-label={t("label")} className="on-film relative bg-film text-film-ink">
        <header className="flex items-center justify-between border-b-2 border-film-ink px-4 py-3">
          <span className="font-display text-lg font-bold leading-none">FIXXY MOTORSERVICE</span>
          <span className="font-mono text-xs">{t("heading")}</span>
        </header>
        <ul className="divide-y divide-film-rule px-4">
          {order.items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-4 py-2.5 text-sm">
              <span>
                {item.name} <span className="font-mono text-film-muted">x{item.quantity}</span>
              </span>
              <span className="font-mono">{baht(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-film-ink px-4 py-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-film-muted">{tSum("subtotal")}</dt>
            <dd className="font-mono">{baht(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-film-muted">{tSum("shipping")}</dt>
            <dd className="font-mono">{order.shippingFee === 0 ? tSum("free") : baht(order.shippingFee)}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <dt>{tSum("total")}</dt>
            <dd className="font-mono">{baht(order.total)}</dd>
          </div>
        </dl>
        <div className="relative border-t-2 border-dashed border-film-rule" aria-hidden>
          <span className="absolute -left-2.5 -top-2.5 size-5 rounded-full bg-ink-950" />
          <span className="absolute -right-2.5 -top-2.5 size-5 rounded-full bg-ink-950" />
        </div>
        <footer className="flex items-end justify-between gap-4 px-4 pb-4 pt-3">
          <div>
            <p className="text-xs text-film-muted">{t("orderCode")}</p>
            <p className="font-mono text-2xl font-medium" data-testid="order-code">
              {order.code}
            </p>
            <p className="text-xs text-film-muted">{tStatus(`payment.${order.paymentMethod}`)}</p>
          </div>
          <Stamp tone={ORDER_TONE[order.status]} surface="film" size="lg" className="bg-film">
            {tStatus(`order.${order.status}`)}
          </Stamp>
        </footer>
      </article>
      <p className="mt-6 text-steel-300">{t("thanks")}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <ButtonLink href="/account?tab=orders">{t("track")}</ButtonLink>
        <ButtonLink href="/shop" variant="secondary">
          {t("keepShopping")}
        </ButtonLink>
      </div>
    </div>
  );
}

export function CheckoutView() {
  const t = useTranslations("cart.checkout");
  const tSum = useTranslations("cart.summary");
  const tCount = useTranslations("cart.drawer");
  const tStatus = useTranslations("status");
  const errorText = useErrorMessage();
  const cart = useCart();
  const auth = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("cod");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [priceNotice, setPriceNotice] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const { refreshing, refresh } = useCartRefresh({ auto: !order });

  const nameValue = name || auth.profile?.fullName || "";
  const phoneValue = phone || auth.profile?.phone || "";

  const place = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidPhone(phoneValue)) {
      setPhoneError(t("phoneError"));
      return;
    }
    setPhoneError(null);
    setPriceNotice(null);
    setBusy(true);
    const shownTotal = cart.total;
    try {
      const created = await api.orders.create({
        shippingName: nameValue.trim(),
        shippingPhone: phoneValue.trim(),
        shippingAddress: address.trim(),
        paymentMethod: payment,
        items: toOrderItems(cart.lines),
        // The server refuses (409) instead of charging a different amount than the one on screen.
        expectedTotal: shownTotal,
      });
      cart.clear();
      setOrder(created);
      toast(t("placed", { code: created.code }), "success");
    } catch (err) {
      if (isApiError(err) && err.status === 409) {
        // 409 means prices changed, stock is short, or an order limit was hit. Re-read the catalog to tell which.
        const report = await refresh();
        if (report.priceChanges.length > 0) {
          setPriceNotice(t("pricesChangedBody", { total: baht(cartTotal(report.lines)) }));
        } else {
          setError(err.message);
        }
      } else {
        setError(errorText(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const soldOut = cart.lines.some((l) => l.stock <= 0);

  if (order) {
    return (
      <Container className="py-10">
        <Receipt order={order} />
      </Container>
    );
  }

  if (!cart.hydrated) {
    return (
      <Container className="py-10">
        <div className="h-64 animate-pulse bg-ink-800" aria-hidden />
      </Container>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <Container className="py-10">
        <EmptyState
          icon={<CartIcon size={26} />}
          title={t("emptyTitle")}
          action={<ButtonLink href="/shop">{t("browse")}</ButtonLink>}
        >
          {t("emptyBody")}
        </EmptyState>
      </Container>
    );
  }

  return (
    <Container className="grid gap-8 py-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start">
      <section aria-labelledby="items-title" className="border border-ink-600 bg-ink-900">
        <div className="flex items-baseline justify-between border-b border-ink-600 px-4 py-3">
          <h2 id="items-title" className="font-display text-xl font-bold">
            {t("itemsTitle")}
          </h2>
          <span className="font-mono text-sm text-steel-400">{tCount("count", { count: cart.count })}</span>
        </div>
        <div className="px-4">
          <CartLines />
        </div>
      </section>

      <div className="space-y-6">
        <section aria-labelledby="summary-title" className="border border-ink-600 bg-ink-900 p-4">
          <h2 id="summary-title" className="font-display text-xl font-bold">
            {t("summaryTitle")}
          </h2>
          <FreeShippingBar subtotal={cart.subtotal} className="mt-4" />
          <dl className="mt-5 space-y-1.5 border-t border-ink-600 pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-steel-400">{tSum("subtotal")}</dt>
              <dd className="font-mono text-steel-100">{baht(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-steel-400">{tSum("shipping")}</dt>
              <dd className="font-mono text-steel-100">{cart.shippingFee === 0 ? tSum("free") : baht(cart.shippingFee)}</dd>
            </div>
            <div className="flex justify-between border-t border-ink-600 pt-2 text-base">
              <dt className="font-semibold text-steel-100">{tSum("total")}</dt>
              <dd className="font-mono text-xl font-medium text-orange-300">{baht(cart.total)}</dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="ship-title" className="border border-ink-600 bg-ink-900 p-4">
          <h2 id="ship-title" className="font-display text-xl font-bold">
            {t("shippingTitle")}
          </h2>
          {auth.status !== "signed-in" ? (
            <div className="mt-4 space-y-3">
              <Notice tone="info" title={t("signInTitle")}>
                {auth.configured ? (
                  <p>{t("signInSaved")}</p>
                ) : (
                  <p>{t("notConfigured")}</p>
                )}
              </Notice>
              {auth.configured && (
                <div className="flex gap-3">
                  <ButtonLink href="/login?next=/checkout">{t("signIn")}</ButtonLink>
                  <ButtonLink href="/register?next=/checkout" variant="secondary">
                    {t("createAccount")}
                  </ButtonLink>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={place} className="mt-4 space-y-4">
              <TextField label={t("recipient")} required autoComplete="name" value={nameValue} onChange={(e) => setName(e.target.value)} />
              <TextField
                label={t("phone")}
                required
                type="tel"
                inputMode="tel"
                maxLength={20}
                autoComplete="tel"
                placeholder="0812345678"
                error={phoneError}
                value={phoneValue}
                onChange={(e) => (setPhone(e.target.value), setPhoneError(null))}
              />
              <TextAreaField
                label={t("address")}
                required
                minLength={10}
                autoComplete="street-address"
                placeholder={t("addressPlaceholder")}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-steel-300">{t("payment")}</legend>
                <div className="space-y-2">
                  {PAYMENT_METHODS.map((m) => (
                    <label key={m} className="block cursor-pointer">
                      <input
                        type="radio"
                        name="payment"
                        value={m}
                        checked={payment === m}
                        onChange={() => setPayment(m)}
                        className="peer sr-only"
                      />
                      <span
                        className={cn(
                          "flex items-baseline justify-between gap-3 border px-3 py-2.5 text-sm transition-colors",
                          "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orange-400",
                          payment === m ? "border-orange-500 bg-ink-800 text-steel-100" : "border-ink-600 text-steel-300 hover:border-steel-400",
                        )}
                      >
                        <span>{tStatus(`payment.${m}`)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {priceNotice && (
                <Notice tone="warn" role="alert" title={t("pricesChangedTitle")}>
                  <p>{priceNotice}</p>
                </Notice>
              )}
              {error && (
                <Notice tone="error" title={t("notPlacedTitle")}>
                  <p>{error}</p>
                  <p className="mt-1">
                    {t.rich("notPlacedHelp", {
                      link: (chunks) => (
                        <Link href="/account?tab=orders" className="text-orange-300 underline underline-offset-2">
                          {chunks}
                        </Link>
                      ),
                    })}
                  </p>
                </Notice>
              )}
              {soldOut && (
                <Notice tone="warn" title={t("soldOutTitle")}>
                  <p>{t("soldOutBody")}</p>
                </Notice>
              )}
              <Button type="submit" size="lg" block loading={busy} disabled={refreshing || soldOut}>
                {busy ? t("placing") : refreshing ? t("checking") : t("place", { total: baht(cart.total) })}
              </Button>
              <p className="text-center text-[0.8125rem] text-steel-400">
                {t("serverConfirms")}{" "}
                <Link href="/shop" className="text-orange-300 underline underline-offset-2">
                  {t("keepShopping")}
                </Link>
              </p>
            </form>
          )}
        </section>
      </div>
    </Container>
  );
}

