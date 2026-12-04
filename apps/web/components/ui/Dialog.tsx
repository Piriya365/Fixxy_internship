"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

type Side = "center" | "right" | "top";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name for the dialog. */
  label: string;
  side?: Side;
  className?: string;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest("[hidden]"));
}

// Only the top-most dialog reacts to Escape/Tab.
const stack: symbol[] = [];

/**
 * Modal surface: portal, focus trap, Escape and backdrop to close, body scroll lock, focus restored on close.
 * Put `data-autofocus` on the element that should receive focus first.
 */
export function Dialog({ open, onClose, label, side = "center", className, children }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open || !mounted) return;
    const id = Symbol("dialog");
    stack.push(id);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("[data-autofocus]") ?? focusables(panel)[0] ?? panel;
    first?.focus();

    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables(panelRef.current);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = items[0]!;
      const lastEl = items[items.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === firstEl || !panelRef.current?.contains(active))) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && (active === lastEl || !panelRef.current?.contains(active))) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const index = stack.indexOf(id);
      if (index >= 0) stack.splice(index, 1);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, mounted]);

  if (!open || !mounted) return null;

  const placement: Record<Side, string> = {
    center: "items-center justify-center p-3 sm:p-6",
    right: "items-stretch justify-end",
    top: "items-start justify-center p-3 pt-[8vh] sm:p-6 sm:pt-[12vh]",
  };
  const panel: Record<Side, string> = {
    center: "max-h-[92dvh] w-full max-w-2xl animate-pop-in overflow-y-auto",
    right: "h-dvh w-full max-w-md animate-slide-in-right overflow-y-auto border-l",
    top: "max-h-[70dvh] w-full max-w-xl animate-slide-in-top overflow-hidden",
  };

  return createPortal(
    <div className={cn("fixed inset-0 z-[60] flex", placement[side])}>
      <div aria-hidden className="absolute inset-0 animate-fade-in bg-ink-950/80 backdrop-blur-[2px]" onClick={() => onClose()} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cn("relative border border-ink-600 bg-ink-800 text-steel-200 outline-none", panel[side], className)}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function CloseButton({ onClick, label }: { onClick: () => void; label?: string }) {
  const t = useTranslations("common.ui");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label ?? t("close")}
      className="grid size-9 place-items-center text-steel-400 transition-colors hover:text-orange-300"
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
        <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </button>
  );
}
