"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { ServiceSlug } from "@fixxy/shared";

/** A request to start the booking wizard, optionally with a service preselected. */
export interface BookingRequest {
  slug: ServiceSlug | null;
  nonce: number;
}

interface UIApi {
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  bookingRequest: BookingRequest | null;
  /** Scroll to the booking wizard on the home page (navigating there first if needed). */
  startBooking: (slug?: ServiceSlug) => void;
}

const noop = () => {};
const UIContext = createContext<UIApi>({
  cartOpen: false,
  setCartOpen: noop,
  paletteOpen: false,
  setPaletteOpen: noop,
  bookingRequest: null,
  startBooking: noop,
});

export function useUI(): UIApi {
  return useContext(UIContext);
}

export function UIProvider({ children }: { children: ReactNode }) {
  const [cartOpen, setCartOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [bookingRequest, setBookingRequest] = useState<BookingRequest | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  const startBooking = useCallback(
    (slug?: ServiceSlug) => {
      setCartOpen(false);
      setPaletteOpen(false);
      if (pathname === "/") {
        setBookingRequest((prev) => ({ slug: slug ?? null, nonce: (prev?.nonce ?? 0) + 1 }));
        document.getElementById("book")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        router.push(slug ? `/?service=${slug}#book` : "/#book");
      }
    },
    [pathname, router],
  );

  const value = useMemo(
    () => ({ cartOpen, setCartOpen, paletteOpen, setPaletteOpen, bookingRequest, startBooking }),
    [cartOpen, paletteOpen, bookingRequest, startBooking],
  );
  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}
