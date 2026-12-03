import { Container } from "@/components/ui/Layout";
import { Reveal } from "@/components/ui/Reveal";

const STEPS = [
  {
    title: "Make an appointment",
    body: "FIXXY makes it easy to schedule online in a few simple steps, so booking a bay takes a minute.",
  },
  {
    title: "Select service",
    body: "We specialize in car services and have more than 20 years of experience. We are car guys from day one, and we love and respect cars.",
  },
  {
    title: "Confirm request",
    body: "Has your request been confirmed? Cutting no-shows, saving time and focusing on serving clients is our top criterion.",
  },
  {
    title: "Get your car",
    body: "Every job ends with a vehicle inspection that keeps your car reliable, safe and fully functioning, based on the manufacturer's guidelines.",
  },
] as const;

/** A real sequence, so the steps are numbered and sit on one rail. */
export function HowTo() {
  return (
    <section aria-labelledby="howto-title" className="py-16 sm:py-24">
      <Container className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 id="howto-title" className="font-display text-title font-bold">
            How to service your car
          </h2>
          <p className="mt-4 max-w-sm text-steel-300">
            Rather than letting your service go by, take these steps to keep your car in good shape until you can afford a full service.
          </p>
        </div>
        <ol className="relative grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-8">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={(i % 2) * 90} className="border-t border-ink-600 pt-4">
                <p className="flex items-baseline gap-3">
                  <span className="font-mono text-sm font-medium text-orange-400">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display text-xl font-semibold">{step.title}</span>
                </p>
                <p className="mt-2 text-sm text-steel-300">{step.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
