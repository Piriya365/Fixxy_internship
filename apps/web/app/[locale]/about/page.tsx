import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Container, PageHeader, SectionHead } from "@/components/ui/Layout";
import { Reveal } from "@/components/ui/Reveal";
import { NumberTicker } from "@/components/ui/magic/NumberTicker";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("about.meta");
  return { title: t("title"), description: t("description") };
}

const GAUGES = [
  { key: "experts", value: 90 },
  { key: "facility", value: 99 },
] as const;

// Names are people's names and stay as written; roles are translated.
const TEAM = [
  { name: "Piriya Inkhan", role: "webFront", href: "https://www.facebook.com/piriya123" },
  { name: "Suphawit Cherdchutum", role: "webFront", href: null },
  { name: "Phoonsup Aunghuab", role: "mobileFront", href: null },
] as const;

/** A 0-100 gauge drawn as a scale with a tick every 10 units. */
function Gauge({ label, value, description }: { label: string; value: number; description: string }) {
  return (
    <div role="img" aria-label={description}>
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

export default async function AboutPage() {
  const t = await getTranslations("about");
  return (
    <>
      <PageHeader title={t("header.title")} description={t("header.description")} />

      <section aria-labelledby="about-title" className="py-16 sm:py-24">
        <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 id="about-title" className="font-display text-title font-bold">
              {t("intro.title")}
            </h2>
            <p className="mt-5 max-w-md text-steel-300">
              {t("intro.body")}
            </p>
            <div className="mt-10 space-y-7">
              {GAUGES.map((g) => {
                const label = t(`gauges.${g.key}`);
                return <Gauge key={g.key} label={label} value={g.value} description={t("gauges.value", { label, value: g.value })} />;
              })}
            </div>
          </div>
          <Reveal>
            <div className="relative">
              <Image
                src="/image/about-1.jpg"
                alt={t("intro.imageAlt")}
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
          <SectionHead id="team-title" title={t("team.title")} meta={t("team.count", { count: TEAM.length })} />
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
                        {t(`team.roles.${m.role}`)}
                        <span className="sr-only"> {t("team.opensFacebook")}</span>
                      </a>
                    ) : (
                      <p className="mt-1 text-steel-300">{t(`team.roles.${m.role}`)}</p>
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
