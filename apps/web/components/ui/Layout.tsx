import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

/** Page title band with the brand's tire-track texture. */
export function PageHeader({
  title,
  description,
  meta,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Right-aligned technical detail (e.g. a result count). */
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="relative overflow-hidden border-b border-ink-700 bg-ink-900">
      <Image
        src="/image/FIXXY_SHOP.png"
        alt=""
        fill
        sizes="100vw"
        quality={45}
        className="hero-photo pointer-events-none object-cover object-right opacity-60 [mask-image:linear-gradient(to_right,transparent_30%,#000)]"
      />
      <Container className="relative py-10 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div className="max-w-2xl">
            <h1 className="font-display text-title font-bold">{title}</h1>
            {description && <p className="mt-3 max-w-xl text-steel-300">{description}</p>}
          </div>
          {meta && <div className="font-mono text-sm text-steel-400">{meta}</div>}
        </div>
        {children}
      </Container>
    </header>
  );
}

type NoticeTone = "info" | "warn" | "error" | "success";
const NOTICE: Record<NoticeTone, string> = {
  info: "border-l-stamp-sky",
  warn: "border-l-stamp-amber",
  error: "border-l-stamp-red",
  success: "border-l-stamp-green",
};

/** An inline message with a coloured rail. Errors say what happened and what to do. */
export function Notice({
  tone = "info",
  title,
  children,
  className,
  role,
}: {
  tone?: NoticeTone;
  title?: string;
  children?: ReactNode;
  className?: string;
  role?: "alert" | "status";
}) {
  return (
    <div
      role={role ?? (tone === "error" ? "alert" : undefined)}
      className={cn("border border-l-4 border-ink-600 bg-ink-800 px-4 py-3 text-sm text-steel-300", NOTICE[tone], className)}
    >
      {title && <p className="font-display text-base font-semibold text-steel-100">{title}</p>}
      {children && <div className={cn(title && "mt-1")}>{children}</div>}
    </div>
  );
}

/** A ruled section header: title on the left, a data readout on the right. */
export function SectionHead({
  title,
  description,
  meta,
  as: Tag = "h2",
  id,
}: {
  title: string;
  description?: ReactNode;
  meta?: ReactNode;
  as?: "h1" | "h2" | "h3";
  id?: string;
}) {
  return (
    <div className="border-t-2 border-orange-500 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <Tag id={id} className="font-display text-title font-bold">
          {title}
        </Tag>
        {meta && <span className="font-mono text-sm text-steel-400">{meta}</span>}
      </div>
      {description && <p className="mt-3 max-w-2xl text-steel-300">{description}</p>}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  icon,
}: {
  /** A decorative glyph (use an icon from components/ui/icons). */
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="bg-hatch border border-dashed border-ink-600 px-6 py-14 text-center">
      {icon && (
        <div aria-hidden className="mx-auto mb-3 grid size-12 place-items-center border border-ink-600 bg-ink-900 text-orange-300">
          {icon}
        </div>
      )}
      <p className="font-display text-xl font-semibold text-steel-100">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-steel-300">{children}</div>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
