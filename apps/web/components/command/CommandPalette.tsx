"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { SERVICES, type Product } from "@fixxy/shared";
import { Dialog } from "@/components/ui/Dialog";
import { SearchIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { baht } from "@/lib/format";
import { SERVICE_UI } from "@/lib/services-ui";
import { THEME_LABEL, otherTheme } from "@/lib/theme";
import { useTheme } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";
import { useUI } from "@/lib/ui-context";

interface Command {
  id: string;
  group: "Go to" | "Actions" | "Book a service" | "Parts";
  label: string;
  hint?: string;
  keywords?: string;
  run: () => void;
}

/** Rank a command against the query: 0 = no match, higher is better. */
export function scoreCommand(command: Pick<Command, "label" | "keywords">, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const label = command.label.toLowerCase();
  if (label.startsWith(q)) return 4;
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 3;
  if (label.includes(q)) return 2;
  if (command.keywords?.toLowerCase().includes(q)) return 1;
  return 0;
}

const GROUP_ORDER: Command["group"][] = ["Go to", "Actions", "Book a service", "Parts"];

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, setCartOpen, startBooking } = useUI();
  const { status, isAdmin, signOut } = useAuth();
  const { toast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const listId = useId();

  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  // Global shortcut: Cmd+K on macOS, Ctrl+K elsewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paletteOpen, setPaletteOpen]);

  useEffect(() => {
    if (!paletteOpen) {
      setQuery("");
      setActive(0);
      setProducts([]);
    }
  }, [paletteOpen]);

  // Live part search from the API once there is something to search for.
  useEffect(() => {
    const q = query.trim();
    if (!paletteOpen || q.length < 2) {
      setProducts([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      api.products
        .list({ q, sort: "name" }, { signal: controller.signal })
        .then((list) => setProducts(list.slice(0, 5)))
        .catch(() => setProducts([]))
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, paletteOpen]);

  const commands = useMemo<Command[]>(() => {
    const go = (href: string) => () => router.push(href);
    const list: Command[] = [
      { id: "home", group: "Go to", label: "Home", keywords: "start main", run: go("/") },
      { id: "shop", group: "Go to", label: "Shop", keywords: "parts products catalog buy", run: go("/shop") },
      { id: "about", group: "Go to", label: "About", keywords: "team facility us", run: go("/about") },
      { id: "checkout", group: "Go to", label: "Checkout", keywords: "pay order basket", run: go("/checkout") },
      { id: "account", group: "Go to", label: "Account", keywords: "orders appointments profile history", run: go("/account") },
    ];
    if (isAdmin) list.push({ id: "admin", group: "Go to", label: "Admin console", keywords: "dashboard manage stats", run: go("/admin") });
    if (status === "signed-in") {
      list.push({
        id: "signout",
        group: "Actions",
        label: "Sign out",
        keywords: "log out logout",
        run: () => {
          void signOut().then(() => toast("Signed out.", "info"));
        },
      });
    } else {
      list.push({ id: "signin", group: "Go to", label: "Sign in", keywords: "log in login", run: go("/login") });
      list.push({ id: "signup", group: "Go to", label: "Create account", keywords: "register sign up", run: go("/register") });
    }
    list.push(
      { id: "book", group: "Actions", label: "Start a booking", keywords: "appointment schedule service reserve", run: () => startBooking() },
      { id: "cart", group: "Actions", label: "Open cart", keywords: "basket", run: () => setCartOpen(true) },
      {
        id: "theme",
        group: "Actions",
        label: `Switch to ${THEME_LABEL[otherTheme(theme)]}`,
        keywords: "theme appearance dark light day night mode",
        run: toggleTheme,
      },
    );
    for (const s of SERVICES) {
      list.push({
        id: `service-${s.slug}`,
        group: "Book a service",
        label: s.title,
        hint: SERVICE_UI[s.slug].short,
        keywords: `${s.slug} ${SERVICE_UI[s.slug].short} book appointment`,
        run: () => startBooking(s.slug),
      });
    }
    for (const p of products) {
      list.push({
        id: `product-${p.id}`,
        group: "Parts",
        label: p.name,
        hint: `${p.brand}  ${baht(p.price)}`,
        keywords: p.brand,
        run: () => router.push(`/shop/${p.id}`),
      });
    }
    return list;
  }, [isAdmin, status, products, router, signOut, toast, startBooking, setCartOpen, theme, toggleTheme]);

  const results = useMemo(() => {
    const scored = commands
      .map((c, i) => ({ c, i, s: c.group === "Parts" ? 2 : scoreCommand(c, query) }))
      .filter((x) => x.s > 0);
    scored.sort((a, b) => GROUP_ORDER.indexOf(a.c.group) - GROUP_ORDER.indexOf(b.c.group) || b.s - a.s || a.i - b.i);
    return scored.map((x) => x.c);
  }, [commands, query]);

  // With an empty query, keep the list short: pages and actions only.
  const visible = useMemo(
    () => (query.trim() ? results : results.filter((c) => c.group !== "Book a service")),
    [results, query],
  );

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (command: Command | undefined) => {
    if (!command) return;
    setPaletteOpen(false);
    command.run();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (visible.length ? (i + 1) % visible.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (visible.length ? (i - 1 + visible.length) % visible.length : 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(Math.max(0, visible.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(visible[active]);
    }
  };

  let lastGroup: string | null = null;

  return (
    <Dialog open={paletteOpen} onClose={() => setPaletteOpen(false)} label="Command palette" side="top">
      <div className="flex max-h-[70dvh] flex-col">
        <div className="flex items-center gap-3 border-b border-ink-600 px-4">
          <SearchIcon className="shrink-0 text-steel-400" />
          <input
            data-autofocus
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={visible[active] ? `${listId}-${visible[active].id}` : undefined}
            aria-autocomplete="list"
            aria-label="Search pages, parts and services"
            placeholder="Search pages, parts and services"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            spellCheck={false}
            className="h-14 flex-1 bg-transparent text-base text-steel-100 placeholder:text-steel-500 focus-visible:outline-none"
          />
          {searching && <Spinner className="text-steel-400" />}
          <kbd className="hidden border border-ink-600 px-1.5 py-0.5 font-mono text-xs text-steel-400 sm:block">Esc</kbd>
        </div>

        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="overflow-y-auto py-2">
          {visible.map((c, i) => {
            const heading = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <li key={c.id} role="presentation">
                {heading && <p className="px-4 pb-1 pt-3 text-xs font-medium text-steel-400">{heading}</p>}
                <div
                  id={`${listId}-${c.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => i !== active && setActive(i)}
                  onClick={() => run(c)}
                  className={cn(
                    "mx-2 flex cursor-pointer items-baseline justify-between gap-4 border-l-2 px-3 py-2.5",
                    i === active ? "border-orange-500 bg-ink-700 text-steel-100" : "border-transparent text-steel-300",
                  )}
                >
                  <span className="truncate">{c.label}</span>
                  {c.hint && <span className="shrink-0 font-mono text-xs text-steel-400">{c.hint}</span>}
                </div>
              </li>
            );
          })}
          {visible.length === 0 && (
            <li role="presentation" className="px-4 py-8 text-center text-sm text-steel-400">
              {searching ? "Searching parts..." : `Nothing matches "${query.trim()}". Try a page name or a part.`}
            </li>
          )}
        </ul>
      </div>
    </Dialog>
  );
}
