import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { Hero } from "@/components/home/Hero";
import { HowTo } from "@/components/home/HowTo";
import { ServiceCatalog } from "@/components/home/ServiceCatalog";
import { ServiceDialogProvider } from "@/components/home/ServiceDialog";
import { ServiceStrip } from "@/components/home/ServiceStrip";
import { VideoSection } from "@/components/home/VideoSection";
import { Container, SectionHead } from "@/components/ui/Layout";
import { BorderBeam } from "@/components/ui/magic/BorderBeam";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home.meta");
  return { title: { absolute: t("title") } };
}

export default async function HomePage() {
  const t = await getTranslations("home.book");
  return (
    <ServiceDialogProvider>
      <Hero />
      <ServiceStrip />
      <ServiceCatalog />
      <VideoSection />
      <HowTo />
      <section id="book" aria-labelledby="book-title" className="border-t border-ink-700 py-16 sm:py-24">
        <Container>
          <SectionHead
            id="book-title"
            title={t("title")}
            description={t("description")}
          />
          <div className="relative mt-8">
            <BookingWizard />
            <BorderBeam size={160} duration={10} />
          </div>
        </Container>
      </section>
    </ServiceDialogProvider>
  );
}
