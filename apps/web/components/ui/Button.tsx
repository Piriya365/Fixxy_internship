import { Link } from "@/i18n/navigation";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface StyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
}

const BASE =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-display font-semibold transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:active:translate-y-0 aria-disabled:cursor-not-allowed";

const VARIANTS: Record<ButtonVariant, string> = {
  // Dark ink on safety orange (5.1:1). The chamfer clips outside outlines, so focus is drawn inside.
  primary:
    "chamfer-sm bg-orange-500 text-on-accent hover:bg-accent-hover focus-visible:outline-offset-[-4px] focus-visible:outline-on-accent disabled:bg-ink-700 disabled:text-steel-500 aria-disabled:bg-ink-700 aria-disabled:text-steel-500",
  secondary:
    "border border-ink-600 text-steel-100 hover:border-orange-400 hover:text-orange-300 disabled:border-ink-700 disabled:text-steel-500 disabled:hover:border-ink-700 disabled:hover:text-steel-500",
  ghost: "text-steel-300 hover:text-orange-300 disabled:text-steel-500 disabled:hover:text-steel-500",
  danger:
    "border border-stamp-red/60 text-stamp-red hover:bg-stamp-red hover:text-on-stamp disabled:border-ink-700 disabled:text-steel-500 disabled:hover:bg-transparent",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-[0.9375rem]",
  lg: "h-12 px-7 text-base",
};

export function buttonClasses({ variant = "primary", size = "md", block }: StyleOptions = {}): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], block && "w-full");
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, StyleOptions {
  loading?: boolean;
}

export function Button({ variant, size, block, loading, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses({ variant, size, block }), className)}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">, StyleOptions {
  href: string;
  children: ReactNode;
}

export function ButtonLink({ href, variant, size, block, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link href={href} className={cn(buttonClasses({ variant, size, block }), className)} {...rest}>
      {children}
    </Link>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-4 animate-spin", className)}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}
