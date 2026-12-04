import { cn } from "@/lib/cn";

/** A grey placeholder block shown while a page loads. Reduced motion stops the pulse (globals.css). */
export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse bg-ink-800", className)} />;
}

/** Wraps a loading layout so screen readers hear one "Loading" instead of a pile of empty boxes. */
export function LoadingRegion({ label = "Loading", children, className }: { label?: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      {children}
    </div>
  );
}
