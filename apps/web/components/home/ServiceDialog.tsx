"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { ServiceSlug } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { CloseButton, Dialog } from "@/components/ui/Dialog";
import { CheckIcon, ServiceIcon } from "@/components/ui/icons";
import { useServiceCopy } from "@/lib/service-copy";
import { SERVICE_UI } from "@/lib/services-ui";
import { useUI } from "@/lib/ui-context";

interface ServiceDialogApi {
  open: (slug: ServiceSlug) => void;
}

const ServiceDialogContext = createContext<ServiceDialogApi>({ open: () => {} });

export function useServiceDialog(): ServiceDialogApi {
  return useContext(ServiceDialogContext);
}

/** One dialog for the whole page; the hero drawing and the service list both open it. */
export function ServiceDialogProvider({ children }: { children: ReactNode }) {
  const [slug, setSlug] = useState<ServiceSlug | null>(null);
  const { startBooking } = useUI();
  const open = useCallback((s: ServiceSlug) => setSlug(s), []);
  const value = useMemo(() => ({ open }), [open]);
  const t = useTranslations("home.dialog");
  const copy = useServiceCopy();
  const service = slug ? { slug, ...copy(slug) } : undefined;

  return (
    <ServiceDialogContext.Provider value={value}>
      {children}
      <Dialog open={Boolean(service)} onClose={() => setSlug(null)} label={service ? t("label", { title: service.title }) : t("fallbackLabel")}>
        {service && (
          <div>
            <div className="flex items-start gap-4 border-b border-ink-600 p-5">
              <div className="grid size-14 shrink-0 place-items-center border border-ink-600 bg-ink-900">
                <ServiceIcon slug={service.slug} size={30} className="text-orange-300" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-2xl font-bold leading-tight">{service.title}</h2>
                <p className="mt-0.5 font-mono text-xs text-steel-400">{SERVICE_UI[service.slug].code}</p>
              </div>
              <CloseButton onClick={() => setSlug(null)} />
            </div>

            <div className="space-y-6 p-5">
              <p className="text-steel-200">{service.description}</p>

              <section className="border-l-2 border-stamp-amber bg-ink-900 px-4 py-3">
                <h3 className="font-display text-base font-semibold text-stamp-amber">{t("symptoms")}</h3>
                <p className="mt-1 text-sm text-steel-200">{service.symptoms}</p>
              </section>

              <section>
                <h3 className="font-display text-base font-semibold">{t("included")}</h3>
                <ul className="mt-2 divide-y divide-ink-700 border-y border-ink-700">
                  {service.included.map((item) => (
                    <li key={item} className="flex items-start gap-3 py-2.5 text-sm text-steel-200">
                      <CheckIcon width={16} height={16} className="mt-0.5 shrink-0 text-stamp-green" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>

              <dl className="grid grid-cols-2 gap-4 border-t border-ink-600 pt-4">
                <div>
                  <dt className="text-sm text-steel-400">{t("estimatedCost")}</dt>
                  <dd className="mt-0.5 font-mono text-base font-medium text-steel-100">{service.priceRange}</dd>
                </div>
                <div>
                  <dt className="text-sm text-steel-400">{t("timeInBay")}</dt>
                  <dd className="mt-0.5 font-mono text-base font-medium text-steel-100">{service.duration}</dd>
                </div>
              </dl>
            </div>

            <div className="flex justify-end gap-3 border-t border-ink-600 p-5">
              <Button variant="secondary" onClick={() => setSlug(null)}>
                {t("close")}
              </Button>
              <Button
                data-autofocus
                onClick={() => {
                  setSlug(null);
                  startBooking(service.slug);
                }}
              >
                {t("book")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </ServiceDialogContext.Provider>
  );
}
