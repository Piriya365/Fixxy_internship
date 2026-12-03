import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Layout";

export default function NotFound() {
  return (
    <Container className="py-24">
      <p className="font-mono text-sm text-steel-400">Error 404</p>
      <h1 className="mt-2 font-display text-display font-bold">That page isn't here</h1>
      <p className="mt-4 max-w-md text-steel-300">The link may be old or mistyped. Try the shop, or book a service.</p>
      <div className="mt-8 flex gap-3">
        <ButtonLink href="/">Back to home</ButtonLink>
        <ButtonLink href="/shop" variant="secondary">
          Browse parts
        </ButtonLink>
      </div>
    </Container>
  );
}
