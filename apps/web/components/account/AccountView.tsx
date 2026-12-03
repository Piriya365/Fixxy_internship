"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import type { Appointment, Order } from "@fixxy/shared";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Container, EmptyState, Notice, PageHeader } from "@/components/ui/Layout";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ACCOUNT_TABS as TABS, type AccountTab } from "@/lib/account-tabs";
import { cn } from "@/lib/cn";
import { AppointmentCard } from "./AppointmentCard";
import { OrderCard } from "./OrderCard";
import { ProfileForm } from "./ProfileForm";

type Loaded<T> = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; items: T[] };

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[4.5rem] animate-pulse bg-ink-800" />
      ))}
    </div>
  );
}

function AccountBody({ initialTab }: { initialTab: AccountTab }) {
  const router = useRouter();
  const { profile, user } = useAuth();
  const [tab, setTab] = useState<AccountTab>(initialTab);
  const [orders, setOrders] = useState<Loaded<Order>>({ status: "loading" });
  const [appointments, setAppointments] = useState<Loaded<Appointment>>({ status: "loading" });

  const load = useCallback(async () => {
    setOrders({ status: "loading" });
    setAppointments({ status: "loading" });
    const [o, a] = await Promise.allSettled([api.me.orders(), api.me.appointments()]);
    setOrders(o.status === "fulfilled" ? { status: "ready", items: o.value } : { status: "error", message: errorMessage(o.reason) });
    setAppointments(a.status === "fulfilled" ? { status: "ready", items: a.value } : { status: "error", message: errorMessage(a.reason) });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selectTab = (next: AccountTab) => {
    setTab(next);
    router.replace(`/account?tab=${next}`, { scroll: false });
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = TABS[(index + delta + TABS.length) % TABS.length]!;
    selectTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  const updateAppointment = (updated: Appointment) =>
    setAppointments((s) => (s.status === "ready" ? { status: "ready", items: s.items.map((x) => (x.id === updated.id ? updated : x)) } : s));

  const renderList = <T,>(state: Loaded<T>, empty: React.ReactNode, render: (items: T[]) => React.ReactNode) => {
    if (state.status === "loading") return <Skeleton />;
    if (state.status === "error")
      return (
        <Notice tone="error" title="Couldn't load this list">
          <p>{state.message}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => void load()}>
            Try again
          </Button>
        </Notice>
      );
    return state.items.length === 0 ? empty : render(state.items);
  };

  return (
    <>
      <PageHeader
        title="Your account"
        description={profile?.fullName ? `Signed in as ${profile.fullName}.` : user?.email ? `Signed in as ${user.email}.` : undefined}
        meta={user?.email}
      />
      <Container className="py-8 sm:py-10">
        <div role="tablist" aria-label="Account sections" className="flex gap-1 border-b border-ink-600">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => selectTab(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={cn(
                "relative -mb-px border-b-2 px-4 py-3 font-display text-base font-semibold transition-colors",
                tab === t.id ? "border-orange-500 text-steel-100" : "border-transparent text-steel-400 hover:text-steel-100",
              )}
            >
              {t.label}
              {t.id !== "profile" && (
                <span className="ml-2 font-mono text-xs text-steel-500">
                  {(t.id === "orders" ? orders : appointments).status === "ready"
                    ? ((t.id === "orders" ? orders : appointments) as { items: unknown[] }).items.length
                    : ""}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="pt-6">
          <div role="tabpanel" id="panel-orders" aria-labelledby="tab-orders" hidden={tab !== "orders"}>
            {tab === "orders" &&
              renderList(
                orders,
                <EmptyState title="No orders yet" action={<ButtonLink href="/shop">Browse parts</ButtonLink>}>
                  When you order parts, you can follow each one here.
                </EmptyState>,
                (items) => (
                  <ul className="space-y-3">
                    {items.map((o, i) => (
                      <OrderCard key={o.id} order={o} defaultOpen={i === 0} />
                    ))}
                  </ul>
                ),
              )}
          </div>
          <div role="tabpanel" id="panel-appointments" aria-labelledby="tab-appointments" hidden={tab !== "appointments"}>
            {tab === "appointments" &&
              renderList(
                appointments,
                <EmptyState title="No appointments yet" action={<ButtonLink href="/#book">Book a service</ButtonLink>}>
                  Book a bay and it will show up here with its status.
                </EmptyState>,
                (items) => (
                  <ul className="space-y-3">
                    {items.map((a, i) => (
                      <AppointmentCard key={a.id} appointment={a} defaultOpen={i === 0} onChange={updateAppointment} />
                    ))}
                  </ul>
                ),
              )}
          </div>
          <div role="tabpanel" id="panel-profile" aria-labelledby="tab-profile" hidden={tab !== "profile"}>
            {tab === "profile" && <ProfileForm />}
          </div>
        </div>
      </Container>
    </>
  );
}

export function AccountView({ initialTab }: { initialTab: AccountTab }) {
  return (
    <RequireAuth>
      <AccountBody initialTab={initialTab} />
    </RequireAuth>
  );
}
