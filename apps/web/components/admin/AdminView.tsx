"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import type { AdminStats } from "@fixxy/shared";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Container, Notice, PageHeader } from "@/components/ui/Layout";
import { api } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/cn";
import { AppointmentsManager } from "./AppointmentsManager";
import { OrdersManager } from "./OrdersManager";
import { Overview } from "./Overview";
import { ProductManager } from "./ProductManager";

type Tab = "overview" | "orders" | "appointments" | "products";
const TABS: { id: Tab }[] = [{ id: "overview" }, { id: "orders" }, { id: "appointments" }, { id: "products" }];

function AdminBody() {
  const t = useTranslations("admin.view");
  const tc = useTranslations("admin.common");
  const errorText = useErrorMessage();
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restockId, setRestockId] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setStats(await api.admin.stats());
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  // Stats refresh every minute, and not while the tab is hidden.
  useEffect(() => {
    void loadStats();
    const id = setInterval(() => {
      if (!document.hidden) void loadStats();
    }, 60_000);
    return () => clearInterval(id);
  }, [loadStats]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = TABS[(i + d + TABS.length) % TABS.length]!;
    setTab(next.id);
    document.getElementById(`admin-tab-${next.id}`)?.focus();
  };

  const clearRestock = useCallback(() => setRestockId(null), []);

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        meta={
          <Button variant="ghost" size="sm" onClick={() => void loadStats()}>
            {t("refresh")}
          </Button>
        }
      />
      <Container className="py-8 sm:py-10">
        <div role="tablist" aria-label={t("tablist")} className="flex gap-1 overflow-x-auto border-b border-ink-600">
          {TABS.map((item, i) => (
            <button
              key={item.id}
              id={`admin-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              aria-controls={`admin-panel-${item.id}`}
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => setTab(item.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-4 py-3 font-display text-base font-semibold transition-colors",
                tab === item.id ? "border-orange-500 text-steel-100" : "border-transparent text-steel-400 hover:text-steel-100",
              )}
            >
              {t(`tabs.${item.id}`)}
            </button>
          ))}
        </div>

        <div className="pt-6" role="tabpanel" id={`admin-panel-${tab}`} aria-labelledby={`admin-tab-${tab}`}>
          {tab === "overview" &&
            (error && !stats ? (
              <Notice tone="error" title={t("statsError")}>
                <p>{error}</p>
                <Button variant="secondary" size="sm" className="mt-3" onClick={() => void loadStats()}>
                  {tc("tryAgain")}
                </Button>
              </Notice>
            ) : !stats ? (
              <div className="h-64 animate-pulse bg-ink-800" aria-busy="true" aria-label={t("loadingStats")} />
            ) : (
              <Overview
                stats={stats}
                onRestock={(id) => {
                  setRestockId(id);
                  setTab("products");
                }}
              />
            ))}
          {tab === "orders" && <OrdersManager />}
          {tab === "appointments" && <AppointmentsManager />}
          {tab === "products" && <ProductManager openId={restockId} onOpened={clearRestock} />}
        </div>
      </Container>
    </>
  );
}

export function AdminView() {
  return (
    <RequireAuth admin>
      <AdminBody />
    </RequireAuth>
  );
}
