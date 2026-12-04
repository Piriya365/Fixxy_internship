import type { Metadata } from "next";
import { BookingWizard } from "@/components/booking/BookingWizard";
import { Hero } from "@/components/home/Hero";
import { HowTo } from "@/components/home/HowTo";
import { ServiceCatalog } from "@/components/home/ServiceCatalog";
import { ServiceDialogProvider } from "@/components/home/ServiceDialog";
import { ServiceStrip } from "@/components/home/ServiceStrip";
import { VideoSection } from "@/components/home/VideoSection";
import { Container, SectionHead } from "@/components/ui/Layout";
import { BorderBeam } from "@/components/ui/magic/BorderBeam";

export const metadata: Metadata = { title: { absolute: "Home | FIXXY MOTORSERVICE" } };

export default function HomePage() {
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
            title="Request an appointment online"
            description="Choose a service and a free time. After you send the request, a representative will call you back to confirm."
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
