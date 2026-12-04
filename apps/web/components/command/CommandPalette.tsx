"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { SERVICES, type Product } from "@fixxy/shared";
import { Dialog } from "@/components/ui/Dialog";
import { SearchIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";
import { baht } from "@/lib/format";
import { useServiceCopy } from "@/lib/service-copy";
import { otherTheme } from "@/lib/theme";
import { useTheme } from "@/lib/theme-context";
import { useToast } from "@/lib/toast-context";
import { useUI } from "@/lib/ui-context";

interface Command {
  id: string;
  /** Key under common.palette.groups; the heading is translated when shown. */
  group: "go" | "actions" | "book" | "parts";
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

const GROUP_ORDER: Command["group"][] = ["go", "actions", "book", "parts"];

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, setCartOpen, startBooking } = useUI();
  const { status, isAdmin, signOut } = useAuth();
  const { toast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const listId = useId();
  const t = useTranslations("common.palette");
  const tCommon = useTranslations("common");
  const copy = useServiceCopy();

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
    const page = (id: "home" | "shop" | "about" | "checkout" | "account" | "admin" | "signIn" | "signUp", href: string): Command => ({
      id,
      group: "go",
      label: t(`commands.${id}`),
      keywords: t(`keywords.${id}`),
      run: go(href),
    });
    const list: Command[] = [
      page("home", "/"),
      page("shop", "/shop"),
      page("about", "/about"),
      page("checkout", "/checkout"),
      page("account", "/account"),
    ];
    if (isAdmin) list.push(page("admin", "/admin"));
    if (status === "signed-in") {
      list.push({
        id: "signout",
        group: "actions",
        label: t("commands.signOut"),
        keywords: t("keywords.signOut"),
        run: () => {
          void signOut().then(() => toast(tCommon("header.signedOut"), "info"));
        },
      });
    } else {
      list.push(page("signIn", "/login"));
      list.push(page("signUp", "/register"));
    }
    list.push(
      { id: "book", group: "actions", label: t("commands.book"), keywords: t("keywords.book"), run: () => startBooking() },
      { id: "cart", group: "actions", label: t("commands.cart"), keywords: t("keywords.cart"), run: () => setCartOpen(true) },
      {
        id: "theme",
        group: "actions",
        label: tCommon("theme.switchTo", { theme: tCommon(`theme.${otherTheme(theme)}`) }),
        keywords: t("keywords.theme"),
        run: toggleTheme,
      },
    );
    for (const s of SERVICES) {
      const short = tCommon(`serviceShort.${s.slug}`);
      list.push({
        id: `service-${s.slug}`,
        group: "book",
        label: copy(s.slug).title,
        hint: short,
        keywords: `${s.slug} ${short} ${t("keywords.service")}`,
        run: () => startBooking(s.slug),
      });
    }
    for (const p of products) {
      list.push({
        id: `product-${p.id}`,
        group: "parts",
        label: p.name,
        hint: `${p.brand}  ${baht(p.price)}`,
        keywords: p.brand,
        run: () => router.push(`/shop/${p.id}`),
      });
    }
    return list;
  }, [isAdmin, status, products, router, signOut, toast, startBooking, setCartOpen, theme, toggleTheme, t, tCommon, copy]);

  const results = useMemo(() => {
    const scored = commands
      .map((c, i) => ({ c, i, s: c.group === "parts" ? 2 : scoreCommand(c, query) }))
      .filter((x) => x.s > 0);
    scored.sort((a, b) => GROUP_ORDER.indexOf(a.c.group) - GROUP_ORDER.indexOf(b.c.group) || b.s - a.s || a.i - b.i);
    return scored.map((x) => x.c);
  }, [commands, query]);

  // With an empty query, keep the list short: pages and actions only.
  const visible = useMemo(
    () => (query.trim() ? results : results.filter((c) => c.group !== "book")),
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
    <Dialog open={paletteOpen} onClose={() => setPaletteOpen(false)} label={t("label")} side="top">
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
            aria-label={t("search")}
            placeholder={t("search")}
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

        <ul ref={listRef} id={listId} role="listbox" aria-label={t("results")} className="overflow-y-auto py-2">
          {visible.map((c, i) => {
            const heading = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <li key={c.id} role="presentation">
                {heading && <p className="px-4 pb-1 pt-3 text-xs font-medium text-steel-400">{t(`groups.${heading}`)}</p>}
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
              {searching ? t("searching") : t("empty", { query: query.trim() })}
            </li>
          )}
        </ul>
      </div>
    </Dialog>
  );
}
