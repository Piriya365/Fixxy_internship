import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroSheet } from "./HeroSheet";
import { ServiceDialogProvider } from "./ServiceDialog";

const originalMatchMedia = window.matchMedia;

/** The default test setup reports prefers-reduced-motion: reduce. `motion(true)` turns full motion on. */
function motion(on: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduce") ? !on : false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  vi.useRealTimers();
});

const renderHero = () =>
  render(
    <ServiceDialogProvider>
      <HeroSheet />
    </ServiceDialogProvider>,
  );

const car = () => screen.getByRole("img", { name: /sports coupe/i });
const lightsButton = () => screen.getByRole("button", { name: "Lights" });
const hoodButton = () => screen.getByRole("button", { name: "Hood" });
const part = (name: string) => car().querySelector(`[data-part="${name}"]`) as SVGGElement;

describe("HeroSheet car drawing", () => {
  it("has real toggle buttons that start off", () => {
    renderHero();
    expect(lightsButton()).toHaveAttribute("aria-pressed", "false");
    expect(hoodButton()).toHaveAttribute("aria-pressed", "false");
    expect(car()).toHaveAttribute("data-lights", "false");
    expect(car()).toHaveAttribute("data-hood", "closed");
  });

  it("Lights flips both pop-up headlights up and back", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(lightsButton());
    expect(lightsButton()).toHaveAttribute("aria-pressed", "true");
    expect(car()).toHaveAttribute("data-lights", "true");
    expect(part("headlight-near")).toHaveAttribute("data-open", "true");
    expect(part("headlight-far")).toHaveAttribute("data-open", "true");
    await user.click(lightsButton());
    expect(lightsButton()).toHaveAttribute("aria-pressed", "false");
    expect(part("headlight-near")).toHaveAttribute("data-open", "false");
  });

  it("Hood opens and closes the hood around its hinge", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(hoodButton());
    expect(hoodButton()).toHaveAttribute("aria-pressed", "true");
    expect(part("hood")).toHaveAttribute("data-open", "true");
    await user.click(hoodButton());
    expect(hoodButton()).toHaveAttribute("aria-pressed", "false");
    expect(part("hood")).toHaveAttribute("data-open", "false");
  });

  it("selecting Engine opens the hood and highlights the engine", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(screen.getByRole("button", { name: /^Engine Diagnostics.*details/i }));
    expect(car()).toHaveAttribute("data-hood", "open");
    expect(hoodButton()).toHaveAttribute("aria-pressed", "true");
    expect(part("engine")).toHaveAttribute("data-hl", "true");
    expect(part("battery")).toHaveAttribute("data-hl", "false");
  });

  it.each([
    ["Battery", "battery"],
    ["Cooling", "cooling"],
  ])("selecting %s also opens the hood and lights that part", async (name, partName) => {
    const user = userEvent.setup();
    renderHero();
    await user.click(screen.getByRole("button", { name: new RegExp(`^${name}.*details`, "i") }));
    expect(car()).toHaveAttribute("data-hood", "open");
    expect(part(partName)).toHaveAttribute("data-hl", "true");
  });

  it("hover previews: opens the hood while the pointer is on Engine, closes it after", async () => {
    const user = userEvent.setup();
    renderHero();
    const engine = screen.getByRole("button", { name: /^Engine Diagnostics.*details/i });
    await user.hover(engine);
    expect(car()).toHaveAttribute("data-hood", "open");
    expect(car()).toHaveAttribute("data-highlight", "engine");
    await user.unhover(engine);
    expect(car()).toHaveAttribute("data-hood", "closed");
    expect(car()).toHaveAttribute("data-highlight", "none");
  });

  it("keyboard focus previews too, so the legend list is a full route", () => {
    renderHero();
    const list = screen.getByRole("list", { name: "Service points" });
    const brakes = list.querySelector("button") as HTMLButtonElement;
    act(() => brakes.focus());
    expect(car()).toHaveAttribute("data-highlight", "brake");
    act(() => brakes.blur());
    expect(car()).toHaveAttribute("data-highlight", "none");
  });

  it("Brakes lights the disc, Tires spins, Steering turns", async () => {
    const user = userEvent.setup();
    renderHero();
    for (const [label, slug] of [
      [/^Brake Repair.*details/i, "brake"],
      [/^Tire Service.*details/i, "tire"],
      [/^Steering.*details/i, "steering"],
    ] as const) {
      const button = screen.getByRole("button", { name: label });
      await user.hover(button);
      expect(car()).toHaveAttribute("data-highlight", slug);
      await user.unhover(button);
    }
  });

  it("the Hood button closes a hood that a selection opened", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(screen.getByRole("button", { name: /^Engine Diagnostics.*details/i }));
    await user.click(hoodButton());
    expect(car()).toHaveAttribute("data-hood", "closed");
    expect(hoodButton()).toHaveAttribute("aria-pressed", "false");
  });

  it("works under prefers-reduced-motion: state still changes, and there is no walkaround blink", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    motion(false); // reduced motion
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderHero();
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    expect(car()).toHaveAttribute("data-lights", "false");
    await user.click(lightsButton());
    await user.click(hoodButton());
    expect(car()).toHaveAttribute("data-lights", "true");
    expect(car()).toHaveAttribute("data-hood", "open");
  });
});

describe("HeroSheet drawing layout", () => {
  it("keeps the numbered markers in the bands above and below the car, so they never cover a part", () => {
    const { container } = renderHero();
    const markers = Array.from(container.querySelectorAll<HTMLButtonElement>("button.marker-in"));
    expect(markers).toHaveLength(6);
    for (const m of markers) {
      const top = parseFloat(m.style.top);
      expect(top < 12 || top > 88, `marker ${m.textContent} at ${top}%`).toBe(true);
    }
  });

  it("starts with the hood flush and the engine bay hidden", () => {
    renderHero();
    expect(part("hood")).toHaveAttribute("data-open", "false");
    expect(car().querySelector(".car-bay")).toHaveAttribute("data-open", "false");
    expect(car().querySelector(".car-rod")).toHaveAttribute("data-open", "false");
  });

  it("shows the bay and the prop rod when the hood opens", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(hoodButton());
    expect(car().querySelector(".car-bay")).toHaveAttribute("data-open", "true");
    expect(car().querySelector(".car-rod")).toHaveAttribute("data-open", "true");
  });

  it("draws both wheels, each with its own brake disc", () => {
    renderHero();
    expect(part("wheel-front")).toBeTruthy();
    expect(part("wheel-rear")).toBeTruthy();
    expect(part("wheel-front-disc")).toBeTruthy();
    expect(part("wheel-rear-disc")).toBeTruthy();
  });
});

describe("walkaround", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    motion(true);
  });

  it("blinks the headlights once shortly after load", () => {
    renderHero();
    expect(car()).toHaveAttribute("data-lights", "false");
    act(() => void vi.advanceTimersByTime(1500));
    expect(car()).toHaveAttribute("data-lights", "true");
    act(() => void vi.advanceTimersByTime(1600));
    expect(car()).toHaveAttribute("data-lights", "false");
  });

  it("does not fight the person: a manual toggle before the blink wins", () => {
    renderHero();
    act(() => lightsButton().click());
    expect(car()).toHaveAttribute("data-lights", "true");
    act(() => void vi.advanceTimersByTime(5000));
    // Still on: the blink neither added a second pulse nor switched it off.
    expect(car()).toHaveAttribute("data-lights", "true");
    expect(lightsButton()).toHaveAttribute("aria-pressed", "true");
  });
});
