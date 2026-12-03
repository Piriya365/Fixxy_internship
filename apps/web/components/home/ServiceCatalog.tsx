"use client";

import { SERVICES } from "@fixxy/shared";
import { Button } from "@/components/ui/Button";
import { ServiceIcon } from "@/components/ui/icons";
import { Container, SectionHead } from "@/components/ui/Layout";
import { Reveal } from "@/components/ui/Reveal";
import { firstSentence, SERVICE_UI } from "@/lib/services-ui";
import { useServiceDialog } from "./ServiceDialog";

const COLUMNS = "grid-cols-[3.5rem_1fr] md:grid-cols-[3.5rem_minmax(0,2.2fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_6rem]";

/** The service list as a price sheet: one ruled row per service, with time and cost in columns. */
export function ServiceCatalog() {
  const { open } = useServiceDialog();
  return (
    <section id="services" aria-labelledby="services-title" className="py-16 sm:py-24">
      <Container>
        <SectionHead
          id="services-title"
          title="Our services"
          meta={`${SERVICES.length} services`}
          description="Every job starts with an inspection. Costs are estimates; we confirm the final price before any work begins."
        />

        <Reveal className="mt-8">
          <div aria-hidden className={`hidden gap-x-6 border-b border-ink-600 pb-2 text-sm text-steel-400 md:grid ${COLUMNS}`}>
            <span className="col-span-2">Service</span>
            <span>Time</span>
            <span>Estimated cost</span>
            <span />
          </div>
          <ul>
            {SERVICES.map((s) => (
              <li key={s.slug} className={`grid items-center gap-x-4 gap-y-2 border-b border-ink-700 py-5 md:gap-x-6 ${COLUMNS}`}>
                <div className="grid size-14 place-items-center border border-ink-600 bg-ink-900">
                  <ServiceIcon slug={s.slug} size={30} className="text-orange-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-semibold">
                    {s.title}
                    <span className="ml-3 align-middle font-mono text-xs font-normal text-steel-500">{SERVICE_UI[s.slug].code}</span>
                  </h3>
                  <p className="mt-1 max-w-xl text-sm text-steel-300">{firstSentence(s.description)}</p>
                </div>
                <p className="col-start-2 font-mono text-sm text-steel-100 md:col-start-auto">
                  <span className="mr-2 font-sans text-steel-400 md:sr-only">Time</span>
                  {s.duration}
                </p>
                <p className="col-start-2 font-mono text-sm text-steel-100 md:col-start-auto">
                  <span className="mr-2 font-sans text-steel-400 md:sr-only">Cost</span>
                  {s.priceRange}
                </p>
                <div className="col-start-2 mt-1 md:col-start-auto md:mt-0 md:justify-self-end">
                  <Button variant="secondary" size="sm" onClick={() => open(s.slug)} aria-label={`${s.title}, details`}>
                    Details
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}
