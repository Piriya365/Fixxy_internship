import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Appointment, Order, StatusEvent } from "@fixxy/shared";
import { AppointmentTimeline, OrderTimeline, buildTimelineSteps } from "./StatusTimeline";
import { ORDER_FLOW, ORDER_LABEL } from "@/lib/status";
import { renderWithIntl as render } from "@/test/intl";

const ev = <S extends string>(status: S, at: string, note: string | null = null): StatusEvent<S> => ({ status, at, note });

describe("buildTimelineSteps", () => {
  it("marks earlier steps done, the current one current, later ones upcoming", () => {
    const steps = buildTimelineSteps({
      flow: ORDER_FLOW,
      labels: ORDER_LABEL,
      status: "processing",
      events: [ev("pending", "2026-12-01T03:00:00Z"), ev("confirmed", "2026-12-01T04:00:00Z"), ev("processing", "2026-12-02T04:00:00Z")],
    });
    expect(steps.map((s) => [s.status, s.state])).toEqual([
      ["pending", "done"],
      ["confirmed", "done"],
      ["processing", "current"],
      ["shipped", "upcoming"],
      ["completed", "upcoming"],
    ]);
  });

  it("marks every step done once the final status is reached", () => {
    const steps = buildTimelineSteps({ flow: ORDER_FLOW, labels: ORDER_LABEL, status: "completed", events: [] });
    expect(steps.every((s) => s.state === "done")).toBe(true);
  });

  it("shows only reached steps plus Cancelled for a cancelled record", () => {
    const steps = buildTimelineSteps({
      flow: ORDER_FLOW,
      labels: ORDER_LABEL,
      status: "cancelled",
      events: [ev("pending", "2026-12-01T03:00:00Z"), ev("confirmed", "2026-12-01T04:00:00Z"), ev("cancelled", "2026-12-01T05:00:00Z", "Out of stock")],
    });
    expect(steps.map((s) => [s.status, s.state])).toEqual([
      ["pending", "done"],
      ["confirmed", "done"],
      ["cancelled", "cancelled"],
    ]);
    expect(steps.at(-1)?.note).toBe("Out of stock");
  });

  it("uses the latest event when a status repeats", () => {
    const steps = buildTimelineSteps({
      flow: ORDER_FLOW,
      labels: ORDER_LABEL,
      status: "confirmed",
      events: [ev("pending", "a"), ev("confirmed", "first"), ev("confirmed", "second", "Called customer")],
    });
    expect(steps[1]).toMatchObject({ at: "second", note: "Called customer" });
  });
});

describe("<OrderTimeline>", () => {
  const order: Pick<Order, "status" | "timeline"> = {
    status: "shipped",
    timeline: [
      ev("pending", "2026-12-03T07:05:00Z"),
      ev("confirmed", "2026-12-03T08:00:00Z"),
      ev("shipped", "2026-12-04T02:30:00Z", "Handed to the courier"),
    ],
  };

  it("renders one list item per step, with its state, and flags the current step", () => {
    render(<OrderTimeline order={order} />);
    const items = within(screen.getByRole("list", { name: /status timeline/i })).getAllByRole("listitem");
    expect(items.map((i) => i.getAttribute("data-state"))).toEqual(["done", "done", "done", "current", "upcoming"]);
    const current = items.filter((i) => i.getAttribute("aria-current") === "step");
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent("Shipped");
  });

  it("shows the time (shop timezone) and the note of reached steps", () => {
    render(<OrderTimeline order={order} />);
    expect(screen.getByText("3 Dec 2026, 14:05")).toBeInTheDocument();
    expect(screen.getByText("Handed to the courier")).toBeInTheDocument();
  });

  it("gives screen readers the state in text, not only colour", () => {
    render(<OrderTimeline order={order} />);
    expect(screen.getByText("(current step)")).toBeInTheDocument();
    expect(screen.getByText("(not yet)")).toBeInTheDocument();
  });
});

describe("<AppointmentTimeline>", () => {
  it("uses the appointment flow and ends in Cancelled when cancelled", () => {
    const appointment: Pick<Appointment, "status" | "timeline"> = {
      status: "cancelled",
      timeline: [ev("pending", "2026-12-03T03:00:00Z"), ev("cancelled", "2026-12-03T04:00:00Z", "Cancelled by customer")],
    };
    render(<AppointmentTimeline appointment={appointment} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((i) => i.getAttribute("data-state"))).toEqual(["done", "cancelled"]);
    expect(items[1]).toHaveTextContent("Cancelled");
    expect(items[1]).toHaveTextContent("Cancelled by customer");
  });

  it("shows the in-progress step as current", () => {
    render(<AppointmentTimeline appointment={{ status: "in_progress", timeline: [] }} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((i) => i.getAttribute("data-state"))).toEqual(["done", "done", "current", "upcoming"]);
    expect(items[2]).toHaveTextContent("In the bay");
  });
});

describe("in Thai", () => {
  it("labels steps from the status messages and dates in the Buddhist year", () => {
    render(
      <OrderTimeline order={{ status: "shipped", timeline: [ev("pending", "2026-12-03T07:05:00Z"), ev("shipped", "2026-12-04T02:30:00Z")] }} />,
      { locale: "th" },
    );
    const list = screen.getByRole("list", { name: "ไทม์ไลน์สถานะ" });
    const items = within(list).getAllByRole("listitem");
    expect(items[3]).toHaveTextContent("จัดส่งแล้ว");
    expect(screen.getByText("(ขั้นตอนปัจจุบัน)")).toBeInTheDocument();
    expect(screen.getByText(/3 ธ\.ค\. 2569/)).toBeInTheDocument();
  });
});
