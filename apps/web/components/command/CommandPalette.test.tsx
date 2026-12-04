import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { ThemeProvider } from "@/lib/theme-context";
import { UIProvider } from "@/lib/ui-context";
import { renderWithIntl } from "@/test/intl";
import { CommandPalette, scoreCommand } from "./CommandPalette";

const push = vi.fn();
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn() }),
  // next-intl reads the real (prefixed) path and strips the locale.
  usePathname: () => "/en/shop",
}));

const fetchMock = vi.fn();

function setup(locale: "en" | "th" = "en") {
  const user = userEvent.setup();
  renderWithIntl(
    <ThemeProvider>
      <UIProvider>
        <CommandPalette />
      </UIProvider>
    </ThemeProvider>,
    { locale },
  );
  return user;
}

const options = () => screen.queryAllByRole("option").map((o) => o.textContent ?? "");

beforeEach(() => {
  push.mockReset();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response("[]", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

describe("scoreCommand", () => {
  it("ranks prefix over word-start over substring over keyword, and 0 for no match", () => {
    const c = { label: "Open cart", keywords: "basket" };
    expect(scoreCommand(c, "op")).toBe(4);
    expect(scoreCommand(c, "ca")).toBe(3);
    expect(scoreCommand(c, "art")).toBe(2);
    expect(scoreCommand(c, "bask")).toBe(1);
    expect(scoreCommand(c, "zzz")).toBe(0);
    expect(scoreCommand(c, "  ")).toBe(1);
  });
});

describe("<CommandPalette> theme command", () => {
  beforeEach(() => document.documentElement.setAttribute("data-theme", "night"));

  it("offers the other theme by name, switches it and remembers the choice", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "theme");
    expect(options()).toEqual(["Switch to Day shift"]);
    await user.keyboard("{Enter}");
    expect(document.documentElement.getAttribute("data-theme")).toBe("day");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("day");
    // And back: the label now names the other theme.
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "dark");
    expect(options()).toEqual(["Switch to Night shift"]);
  });
});

describe("<CommandPalette>", () => {
  it("is closed until Ctrl+K, then opens with the search field focused", async () => {
    const user = setup();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("dialog", { name: /command palette/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveFocus();
  });

  it("also opens with Cmd+K and toggles closed on a second press", async () => {
    const user = setup();
    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lists pages and actions when the query is empty", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    const labels = options();
    expect(labels).toEqual(expect.arrayContaining(["Home", "Shop", "About", "Checkout", "Account", "Start a booking", "Open cart"]));
    // Services are only suggested once you type.
    expect(labels.some((l) => l.includes("Brake"))).toBe(false);
  });

  it("filters as you type", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "sho");
    expect(options()).toEqual(["Shop"]);

    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "brake");
    expect(options().some((l) => l.includes("Brake Repair & Service"))).toBe(true);
    expect(options().every((l) => !l.startsWith("Shop"))).toBe(true);
  });

  it("matches on keywords too", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "basket");
    expect(options()).toEqual(expect.arrayContaining(["Checkout", "Open cart"]));
  });

  it("shows an empty message when nothing matches", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "qqqq");
    await waitFor(() => expect(screen.getByText(/nothing matches "qqqq"/i)).toBeInTheDocument());
    expect(options()).toEqual([]);
  });

  it("runs the highlighted command on Enter and closes", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "sho{Enter}");
    expect(push).toHaveBeenCalledWith("/en/shop");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("moves the highlight with the arrow keys", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    const input = screen.getByRole("combobox");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    expect(input.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[1]?.id);
    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/en/shop");
  });

  it("closes on Escape", async () => {
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("searches products through the API once the query has two characters", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify([{ id: "abc123", name: "Oil filter", brand: "Bosch", price: 250 }]), { status: 200 }),
    );
    const user = setup();
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "oil");
    const hit = await screen.findByRole("option", { name: /oil filter/i });
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toContain("/products?q=oil");
    await user.click(hit);
    expect(push).toHaveBeenCalledWith("/en/shop/abc123");
  });
});

describe("<CommandPalette> in Thai", () => {
  it("shows Thai labels, still matches English keywords, and keeps the Thai locale in links", async () => {
    const user = setup("th");
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("dialog", { name: "แถบคำสั่ง" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("ค้นหาหน้า อะไหล่ และบริการ")).toBeInTheDocument();
    expect(options()).toEqual(expect.arrayContaining(["หน้าแรก", "ร้านอะไหล่", "เปิดตะกร้า"]));
    expect(screen.getByText("ไปที่")).toBeInTheDocument();

    await user.type(screen.getByRole("combobox"), "เบรก");
    expect(options().some((l) => l.includes("ซ่อมและบำรุงรักษาระบบเบรก"))).toBe(true);

    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "basket");
    expect(options()).toEqual(expect.arrayContaining(["ชำระเงิน", "เปิดตะกร้า"]));

    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "ร้าน{Enter}");
    expect(push).toHaveBeenCalledWith("/th/shop");
  });
});
