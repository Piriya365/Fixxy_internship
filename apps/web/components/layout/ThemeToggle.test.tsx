import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { ThemeProvider } from "@/lib/theme-context";
import { renderWithIntl } from "@/test/intl";
import { ThemeToggle } from "./ThemeToggle";

const attr = () => document.documentElement.getAttribute("data-theme");

function mount(locale: "en" | "th" = "en") {
  return renderWithIntl(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
    { locale },
  );
}

describe("ThemeToggle", () => {
  beforeEach(() => document.documentElement.setAttribute("data-theme", "night"));
  afterEach(() => document.documentElement.removeAttribute("data-theme"));

  it("names the theme you will get and switches Night shift to Day shift", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button", { name: "Switch to Day shift" }));
    expect(attr()).toBe("day");
    expect(screen.getByRole("button", { name: "Switch to Night shift" })).toBeInTheDocument();
  });

  it("persists the choice in localStorage", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole("button"));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("day");
    await user.click(screen.getByRole("button"));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("night");
    expect(attr()).toBe("night");
  });

  it("starts from whatever the inline script already put on <html>", () => {
    document.documentElement.setAttribute("data-theme", "day");
    mount();
    expect(screen.getByRole("button", { name: "Switch to Night shift" })).toBeInTheDocument();
  });

  it("speaks Thai on /th", async () => {
    const user = userEvent.setup();
    mount("th");
    await user.click(screen.getByRole("button", { name: "เปลี่ยนเป็นโหมดกลางวัน" }));
    expect(screen.getByRole("button", { name: "เปลี่ยนเป็นโหมดกลางคืน" })).toHaveAttribute("title", "เปลี่ยนเป็นโหมดกลางคืน");
  });

  it("two toggles stay in sync", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ThemeProvider>
        <ThemeToggle />
        <ThemeToggle />
      </ThemeProvider>,
    );
    await user.click(screen.getAllByRole("button")[0]!);
    for (const b of screen.getAllByRole("button")) expect(b).toHaveAccessibleName("Switch to Night shift");
    act(() => {});
  });
});
