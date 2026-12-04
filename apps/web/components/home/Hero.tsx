"use client";

import { Fragment } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { FREE_SHIPPING_THRESHOLD } from "@fixxy/shared";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Layout";
import { baht } from "@/lib/format";
import { useUI } from "@/lib/ui-context";
import { HeroSheet } from "./HeroSheet";

export function Hero() {
  const { startBooking } = useUI();
  const t = useTranslations("home.hero");
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden border-b border-ink-700">
      <Image
        src="/image/FIXXY_SHOP.png"
        alt=""
        fill
        priority
        sizes="100vw"
        quality={45}
        className="hero-photo pointer-events-none object-cover object-left-top opacity-30 [mask-image:linear-gradient(to_bottom,#000,transparent_85%)]"
      />
      <Container className="relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
        <div className="lg:col-span-5">
          <h1 id="hero-title" className="font-display text-display font-bold">
            {/* Thai has no spaces between words, so the browser may break inside a phrase ("ซ่อม|รถ").
                Spaces in the message mark the allowed breaks; each phrase stays on one line. */}
            {t("title")
              .split(" ")
              .map((phrase, i) => (
                <Fragment key={i}>
                  {i > 0 && " "}
                  <span className="whitespace-nowrap">{phrase}</span>
                </Fragment>
              ))}
          </h1>
          <p className="mt-5 max-w-md text-lg text-steel-300">
            {t("body", { amount: baht(FREE_SHIPPING_THRESHOLD) })}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => startBooking()}>
              {t("book")}
            </Button>
            <ButtonLink href="/shop" variant="secondary" size="lg">
              {t("browse")}
            </ButtonLink>
          </div>
        </div>
        <div className="lg:col-span-7">
          <HeroSheet />
        </div>
      </Container>
    </section>
  );
}
