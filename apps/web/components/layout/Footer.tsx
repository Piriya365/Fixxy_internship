import Link from "next/link";
import { BAYS_PER_SLOT, SERVICES } from "@fixxy/shared";
import { Container } from "@/components/ui/Layout";
import { Logo } from "@/components/ui/Logo";
import { SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "@/lib/config";
import { SERVICE_UI } from "@/lib/services-ui";

const POPULAR = ["tire", "brake", "engine", "steering"] as const;

/** Laid out like the title block on a drawing: ruled cells, each with one fact. */
export function Footer() {
  const services = SERVICES.filter((s) => (POPULAR as readonly string[]).includes(s.slug));
  return (
    <footer className="mt-24 border-t border-ink-700 bg-ink-900">
      <Container className="py-12">
        <div className="grid border border-ink-600 md:grid-cols-12">
          <div className="border-b border-ink-600 p-6 md:col-span-4 md:border-b-0 md:border-r">
            <Logo size="lg" />
            <p className="mt-4 max-w-xs text-sm text-steel-300">
              Every service is screened and rated so you get the best work on your car.
            </p>
            <p className="mt-6 text-sm text-steel-400">Support line</p>
            <a href={SUPPORT_PHONE_HREF} className="font-mono text-2xl font-medium text-steel-100 transition-colors hover:text-orange-300">
              {SUPPORT_PHONE}
            </a>
          </div>

          <div className="border-b border-ink-600 p-6 md:col-span-3 md:border-b-0 md:border-r">
            <h2 className="font-display text-lg font-semibold">Workshop hours</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4 border-b border-ink-700 pb-2">
                <dt className="text-steel-400">Monday to Saturday</dt>
                <dd className="font-mono text-steel-100">09:00 - 18:00</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-ink-700 pb-2">
                <dt className="text-steel-400">Sunday</dt>
                <dd className="font-mono text-steel-100">Closed</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-steel-400">Bays per hour</dt>
                <dd className="font-mono text-steel-100">{BAYS_PER_SLOT}</dd>
              </div>
            </dl>
          </div>

          <nav aria-label="Footer" className="border-b border-ink-600 p-6 md:col-span-2 md:border-b-0 md:border-r">
            <h2 className="font-display text-lg font-semibold">The shop</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {[
                ["/about", "About us"],
                ["/about#team", "Our team"],
                ["/shop", "Parts shop"],
                ["/account", "Your account"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link href={href!} className="inline-block py-1 text-steel-300 transition-colors hover:text-orange-300">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Popular services" className="p-6 md:col-span-3">
            <h2 className="font-display text-lg font-semibold">Popular services</h2>
            <ul className="mt-3 space-y-1 text-sm">
              {services.map((s) => (
                <li key={s.slug}>
                  <Link href={`/?service=${s.slug}#book`} className="inline-flex items-baseline gap-2 py-1 text-steel-300 transition-colors hover:text-orange-300">
                    {SERVICE_UI[s.slug].short}
                    <span className="font-mono text-xs text-steel-500">{SERVICE_UI[s.slug].code}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="mt-6 text-sm text-steel-400">&copy; {new Date().getFullYear()} FIXXY MOTORSERVICE. All rights reserved.</p>
      </Container>
    </footer>
  );
}
