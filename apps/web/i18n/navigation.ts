import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/** Locale-aware Link and router: `href="/shop"` becomes /en/shop or /th/shop. Use these, not next/link. */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
