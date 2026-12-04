import { Container } from "@/components/ui/Layout";
import { Bone, LoadingRegion } from "@/components/ui/Skeleton";

/** Shown at once on any navigation whose page is still on its way from the server. */
export default function Loading() {
  return (
    <LoadingRegion>
      <div className="border-b border-ink-700 bg-ink-900">
        <Container className="py-10 sm:py-14">
          <Bone className="h-10 w-48" />
          <Bone className="mt-4 h-4 w-80 max-w-full" />
        </Container>
      </div>
      <Container className="space-y-3 py-8 sm:py-10">
        <Bone className="h-16" />
        <Bone className="h-16" />
        <Bone className="h-16" />
      </Container>
    </LoadingRegion>
  );
}
