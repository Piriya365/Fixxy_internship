import type { Metadata } from "next";
import Image from "next/image";
import { Container, PageHeader, SectionHead } from "@/components/ui/Layout";
import { Reveal } from "@/components/ui/Reveal";
import { NumberTicker } from "@/components/ui/magic/NumberTicker";

export const metadata: Metadata = {
  title: "About us",
  description: "FIXXY MOTORSERVICE makes auto repair more convenient: online booking, live bay availability and a parts shop.",
};

const GAUGES = [
  { label: "Highly qualified experts", value: 90 },
  { label: "Clean, modern facility", value: 99 },
] as const;

const TEAM = [
  { name: "Piriya Inkhan", role: "Front end (Web App)", href: "https://www.facebook.com/piriya123" },
  { name: "Suphawit Cherdchutum", role: "Front end (Web App)", href: null },
  { name: "Phoonsup Aunghuab", role: "Front end (Mobile App)", href: null },
] as const;

/** A 0-100 gauge drawn as a scale with a tick every 10 units. */
function Gauge({ label, value }: { label: string; value: number }) {
  return (
    <div role="img" aria-label={`${label}: ${value} percent`}>
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-display text-lg font-semibold text-steel-100">{label}</p>
        <p className="font-mono text-lg font-medium text-orange-300">
          <NumberTicker value={value} duration={900} delay={200} />%
        </p>
      </div>
      <div className="mt-2 h-2.5 bg-ink-700">
        <div className="gauge-fill h-full bg-orange-500" style={{ width: `${value}%` }} />
      </div>
      <div
        aria-hidden
        className="mt-1 h-1.5 border-x border-steel-500"
        style={{
          backgroundImage: "repeating-linear-gradient(to right, var(--color-steel-500) 0 1px, transparent 1px 10%)",
          backgroundSize: "100% 60%",
          backgroundRepeat: "no-repeat",
        }}
      />
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      <PageHeader title="About" description="One place to book your repair, see which bays are free and order the parts you need." />

      <section aria-labelledby="about-title" className="py-16 sm:py-24">
        <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 id="about-title" className="font-display text-title font-bold">
              We make auto repair more convenient
            </h2>
            <p className="mt-5 max-w-md text-steel-300">
              FIXXY gives car owners a straight path from "something sounds wrong" to a booked bay: pick the service, see the
              hours that are free, and get a ticket with your booking code. The parts shop is next door, online.
            </p>
            <div className="mt-10 space-y-7">
              {GAUGES.map((g) => (
                <Gauge key={g.label} {...g} />
              ))}
            </div>
          </div>
          <Reveal>
            <div className="relative">
              <Image
                src="/image/about-1.jpg"
                alt="A mechanic's gloved hands holding a brake rotor on a car"
                width={795}
                height={530}
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="chamfer h-auto w-full"
              />
            </div>
          </Reveal>
        </Container>
      </section>

      <section id="team" aria-labelledby="team-title" className="border-t border-ink-700 py-16 sm:py-24">
        <Container>
          <SectionHead id="team-title" title="Team members" meta={`${TEAM.length} people`} />
          <ul className="mt-8 grid gap-px border border-ink-600 bg-ink-600 sm:grid-cols-3">
            {TEAM.map((m, i) => (
              <li key={m.name} className="bg-ink-950">
                <Reveal delay={i * 90}>
                  <div className="on-film bg-grid grid aspect-[4/3] place-items-center bg-film">
                    <Image src="/image/no_image.png" alt="" width={198} height={180} className="h-auto w-28 opacity-70 mix-blend-multiply" />
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-xl font-semibold">{m.name}</h3>
                    {m.href ? (
                      <a href={m.href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-orange-300 underline underline-offset-2 hover:text-orange-400">
                        {m.role}
                        <span className="sr-only"> (opens Facebook in a new tab)</span>
                      </a>
                    ) : (
                      <p className="mt-1 text-steel-300">{m.role}</p>
                    )}
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}
