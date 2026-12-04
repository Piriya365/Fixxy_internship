import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BorderBeam } from "./BorderBeam";
import { Marquee } from "./Marquee";
import { NumberTicker } from "./NumberTicker";

describe("NumberTicker", () => {
  it("renders the final value up front, so no-JS and screen readers get the real number", () => {
    render(<NumberTicker value={1290} />);
    expect(screen.getByText("1,290")).toBeInTheDocument();
  });
});

describe("Marquee", () => {
  it("repeats its content but exposes only the first copy", () => {
    render(
      <Marquee label="Services" repeat={3}>
        <span>Brakes</span>
      </Marquee>,
    );
    const region = screen.getByRole("region", { name: "Services" });
    expect(region.children).toHaveLength(3);
    expect([...region.children].map((c) => c.getAttribute("aria-hidden"))).toEqual([null, "true", "true"]);
    expect(screen.getAllByText("Brakes")).toHaveLength(3);
  });
});

describe("BorderBeam", () => {
  it("is decorative and takes its timing from props", () => {
    const { container } = render(<BorderBeam size={80} duration={5} />);
    const beam = container.firstElementChild as HTMLElement;
    expect(beam).toHaveAttribute("aria-hidden", "true");
    expect(beam.style.getPropertyValue("--beam-size")).toBe("80px");
    expect(beam.style.getPropertyValue("--beam-duration")).toBe("5s");
  });
});
