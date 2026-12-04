import { getTranslations } from "next-intl/server";
import { Container, SectionHead } from "@/components/ui/Layout";
import { Reveal } from "@/components/ui/Reveal";

export async function VideoSection() {
  const t = await getTranslations("home.video");
  return (
    <section aria-labelledby="video-title" className="border-y border-ink-700 bg-ink-900 py-16 sm:py-24">
      <Container>
        <SectionHead id="video-title" title={t("title")} meta={t("meta")} />
        <Reveal className="mt-8">
          <video
            controls
            preload="none"
            playsInline
            poster="/image/about-1.jpg"
            className="mx-auto aspect-video w-full max-w-5xl border border-ink-600 bg-ink-950"
          >
            <source src="/image/video.mp4" type="video/mp4" />
            {t("fallback")}
          </video>
        </Reveal>
      </Container>
    </section>
  );
}
