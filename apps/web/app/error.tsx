"use client";

import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Layout";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container className="py-24">
      <h1 className="font-display text-title font-bold">Something broke on our side</h1>
      <p className="mt-3 max-w-md text-steel-300">The page failed to load. Try again, and if it keeps happening, call the workshop.</p>
      <Button className="mt-6" onClick={reset}>
        Try again
      </Button>
    </Container>
  );
}
