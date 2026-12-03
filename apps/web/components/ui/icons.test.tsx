import { render } from "@testing-library/react";
import { SERVICES } from "@fixxy/shared";
import { describe, expect, it } from "vitest";
import {
  BrakeIcon,
  CalendarIcon,
  CarIcon,
  CartIcon,
  ClockIcon,
  EngineIcon,
  GaugeIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  ServiceIcon,
  ShieldIcon,
  SteeringIcon,
  TireIcon,
  UserIcon,
  WrenchIcon,
} from "./icons";

const svgOf = (ui: React.ReactElement) => render(ui).container.querySelector("svg") as SVGSVGElement;

describe("icon wrapper", () => {
  it("renders an svg that is hidden from assistive tech, 20px by default", () => {
    const svg = svgOf(<CartIcon />);
    expect(svg).toBeTruthy();
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("width")).toBe("20");
    expect(svg.getAttribute("height")).toBe("20");
  });

  it("keeps old call sites working: width/height set the size, size wins when given", () => {
    expect(svgOf(<SearchIcon width={16} height={16} />).getAttribute("width")).toBe("16");
    expect(svgOf(<SearchIcon size={32} />).getAttribute("width")).toBe("32");
  });

  it("passes className through and uses currentColor so themes can colour it", () => {
    const svg = svgOf(<MenuIcon className="text-orange-300" />);
    expect(svg.getAttribute("class")).toContain("text-orange-300");
    expect(svg.outerHTML).toContain("currentColor");
  });

  it.each([
    ["CartIcon", CartIcon],
    ["PlusIcon", PlusIcon],
    ["UserIcon", UserIcon],
    ["ShieldIcon", ShieldIcon],
    ["GaugeIcon", GaugeIcon],
    ["CalendarIcon", CalendarIcon],
    ["ClockIcon", ClockIcon],
    ["WrenchIcon", WrenchIcon],
    ["CarIcon", CarIcon],
    ["EngineIcon", EngineIcon],
    ["SteeringIcon", SteeringIcon],
    ["TireIcon", TireIcon],
    ["BrakeIcon", BrakeIcon],
  ])("%s renders", (_name, Icon) => {
    expect(svgOf(<Icon />).querySelector("path, circle, rect, line, ellipse")).toBeTruthy();
  });

  it("ServiceIcon has a glyph for every service in the catalog", () => {
    for (const s of SERVICES) {
      const svg = svgOf(<ServiceIcon slug={s.slug} />);
      expect(svg, s.slug).toBeTruthy();
      expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("the custom brake glyph follows the size prop", () => {
    expect(svgOf(<BrakeIcon size={40} />).getAttribute("width")).toBe("40");
  });
});
