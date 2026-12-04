import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/intl";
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

const renderHero = (locale: "en" | "th" = "en") =>
  renderWithIntl(
    <ServiceDialogProvider>
      <HeroSheet />
    </ServiceDialogProvider>,
    { locale },
  );

const car = () => screen.getByRole("img", { name: /sports coupe/i });
const lightsButton = () => screen.getByRole("button", { name: "Lights" });
const hoodButton = () => screen.getByRole("button", { name: "Hood" });
const doorButton = () => screen.getByRole("button", { name: "Door" });
const part = (name: string) => car().querySelector(`[data-part="${name}"]`) as Element;
const pose = (name: string) => car().querySelector(`img[data-pose="${name}"]`) as HTMLImageElement;

describe("HeroSheet car photo", () => {
  it("has real toggle buttons that start off", () => {
    renderHero();
    expect(lightsButton()).toHaveAttribute("aria-pressed", "false");
    expect(hoodButton()).toHaveAttribute("aria-pressed", "false");
    expect(doorButton()).toHaveAttribute("aria-pressed", "false");
    expect(car()).toHaveAttribute("data-lights", "false");
    expect(car()).toHaveAttribute("data-hood", "closed");
    expect(car()).toHaveAttribute("data-door", "closed");
  });

  it("stacks one aligned photo per pose, sized for the screen", () => {
    renderHero();
    for (const name of ["base", "hood", "door"]) {
      expect(pose(name)).toHaveAttribute("src", `/image/car/car-${name}-1500.webp`);
      expect(pose(name).getAttribute("srcset")).toContain(`/image/car/car-${name}-900.webp 900w`);
    }
    expect(pose("hood")).toHaveAttribute("data-shown", "false");
    expect(pose("door")).toHaveAttribute("data-shown", "false");
  });

  it("Lights switches the headlights on and off", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(lightsButton());
    expect(lightsButton()).toHaveAttribute("aria-pressed", "true");
    expect(car()).toHaveAttribute("data-lights", "true");
    expect(part("headlights")).toHaveAttribute("data-on", "true");
    await user.click(lightsButton());
    expect(lightsButton()).toHaveAttribute("aria-pressed", "false");
    expect(part("headlights")).toHaveAttribute("data-on", "false");
  });

  it("Hood shows the hood-up photo and back", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(hoodButton());
    expect(hoodButton()).toHaveAttribute("aria-pressed", "true");
    expect(pose("hood")).toHaveAttribute("data-shown", "true");
    await user.click(hoodButton());
    expect(hoodButton()).toHaveAttribute("aria-pressed", "false");
    expect(pose("hood")).toHaveAttribute("data-shown", "false");
  });

  it("Door shows the open-door photo and back", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(doorButton());
    expect(doorButton()).toHaveAttribute("aria-pressed", "true");
    expect(car()).toHaveAttribute("data-door", "open");
    expect(pose("door")).toHaveAttribute("data-shown", "true");
    await user.click(doorButton());
    expect(car()).toHaveAttribute("data-door", "closed");
  });

  it("opens the hood and the door one at a time", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(hoodButton());
    await user.click(doorButton());
    expect(car()).toHaveAttribute("data-door", "open");
    expect(car()).toHaveAttribute("data-hood", "closed");
    expect(hoodButton()).toHaveAttribute("aria-pressed", "false");
    await user.click(hoodButton());
    expect(car()).toHaveAttribute("data-hood", "open");
    expect(car()).toHaveAttribute("data-door", "closed");
  });

  it("lights stay on while the hood or the door changes", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(lightsButton());
    await user.click(hoodButton());
    await user.click(doorButton());
    expect(car()).toHaveAttribute("data-lights", "true");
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

  it("an open door gives way while an under-hood point is previewed, and comes back", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(doorButton());
    const engine = screen.getByRole("button", { name: /^Engine Diagnostics.*details/i });
    await user.hover(engine);
    expect(car()).toHaveAttribute("data-hood", "open");
    expect(car()).toHaveAttribute("data-door", "closed");
    await user.unhover(engine);
    expect(car()).toHaveAttribute("data-door", "open");
  });

  it("Door closes a hood that a selection opened", async () => {
    const user = userEvent.setup();
    renderHero();
    await user.click(screen.getByRole("button", { name: /^Engine Diagnostics.*details/i }));
    await user.click(doorButton());
    expect(car()).toHaveAttribute("data-hood", "closed");
    expect(car()).toHaveAttribute("data-door", "open");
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

  it("Brakes, Tires and Steering each ring their own part", async () => {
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
      expect(part(slug)).toHaveAttribute("data-hl", "true");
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

describe("HeroSheet layout", () => {
  it("keeps the numbered markers in the bands above and below the car, so they never cover a part", () => {
    const { container } = renderHero();
    const markers = Array.from(container.querySelectorAll<HTMLButtonElement>("button.marker-in"));
    expect(markers).toHaveLength(6);
    for (const m of markers) {
      const top = parseFloat(m.style.top);
      expect(top < 12 || top > 88, `marker ${m.textContent} at ${top}%`).toBe(true);
    }
  });

  it("has a ring for every service point, all off at rest", () => {
    renderHero();
    for (const slug of ["brake", "tire", "engine", "battery", "cooling", "steering"]) {
      expect(part(slug)).toHaveAttribute("data-hl", "false");
    }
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

describe("HeroSheet in Thai", () => {
  it("labels the toggles, the legend and the service sheet in Thai, and keeps the data attributes", async () => {
    const user = userEvent.setup();
    renderHero("th");
    const hood = screen.getByRole("button", { name: "ฝากระโปรง" });
    expect(screen.getByRole("button", { name: "ไฟหน้า" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "ประตู" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /รถสปอร์ตคูเป้/ })).toHaveAttribute("data-hood", "closed");
    expect(screen.getByText("2 ช่องซ่อมทุกชั่วโมง")).toBeInTheDocument();

    const list = screen.getByRole("list", { name: "จุดบริการ" });
    expect(list).toHaveTextContent("เบรก");
    await user.click(hood);
    expect(hood).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "ซ่อมและบำรุงรักษาระบบเบรก รายละเอียด" }));
    const dialog = screen.getByRole("dialog", { name: "ซ่อมและบำรุงรักษาระบบเบรก รายละเอียด" });
    expect(dialog).toHaveTextContent("อาการที่พบบ่อย");
    expect(screen.getByRole("button", { name: "จองบริการนี้" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "ปิด" })).toHaveLength(2);
  });
});
