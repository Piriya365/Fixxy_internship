import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Layout";
import { Reveal } from "@/components/ui/Reveal";

const STEPS = ["appointment", "select", "confirm", "collect"] as const;

/** A real sequence, so the steps are numbered and sit on one rail. */
export async function HowTo() {
  const t = await getTranslations("home.howTo");
  return (
    <section aria-labelledby="howto-title" className="py-16 sm:py-24">
      <Container className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 id="howto-title" className="font-display text-title font-bold">
            {t("title")}
          </h2>
          <p className="mt-4 max-w-sm text-steel-300">
            {t("intro")}
          </p>
        </div>
        <ol className="relative grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-8">
          {STEPS.map((step, i) => (
            <li key={step}>
              <Reveal delay={(i % 2) * 90} className="border-t border-ink-600 pt-4">
                <p className="flex items-baseline gap-3">
                  <span className="font-mono text-sm font-medium text-orange-400">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display text-xl font-semibold">{t(`steps.${step}.title`)}</span>
                </p>
                <p className="mt-2 text-sm text-steel-300">{t(`steps.${step}.body`)}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
