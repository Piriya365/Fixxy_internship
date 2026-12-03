import { Container, SectionHead } from "@/components/ui/Layout";
import { Reveal } from "@/components/ui/Reveal";

export function VideoSection() {
  return (
    <section aria-labelledby="video-title" className="border-y border-ink-700 bg-ink-900 py-16 sm:py-24">
      <Container>
        <SectionHead id="video-title" title="Maintenance & repairs" meta="Video, 2 min 20 s" />
        <Reveal className="mt-8">
          <video
            controls
            preload="none"
            playsInline
            poster="/image/about-1.jpg"
            className="mx-auto aspect-video w-full max-w-5xl border border-ink-600 bg-ink-950"
          >
            <source src="/image/video.mp4" type="video/mp4" />
            Your browser can't play this video. You can download it from /image/video.mp4.
          </video>
        </Reveal>
      </Container>
    </section>
  );
}
