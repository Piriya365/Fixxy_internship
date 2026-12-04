import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { APPOINTMENT_STATUSES, ORDER_STATUSES, ORDER_TRANSITIONS, APPOINTMENT_TRANSITIONS } from "@fixxy/shared";
import { nextAppointmentStatuses, nextOrderStatuses } from "@/lib/status";
import enStatus from "@/messages/en/status.json";
import { renderWithIntl } from "@/test/intl";
import { StatusUpdateForm } from "./StatusUpdateForm";

const render = renderWithIntl;
const orderLabel = (s: keyof typeof enStatus.order) => enStatus.order[s];
const apptLabel = (s: keyof typeof enStatus.appointment) => enStatus.appointment[s];
const optionLabels = () => within(screen.getByLabelText("New status")).getAllByRole("option").map((o) => o.textContent);

describe("allowed next statuses", () => {
  it("come straight from the shared transition tables", () => {
    for (const s of ORDER_STATUSES) expect(nextOrderStatuses(s)).toEqual(ORDER_TRANSITIONS[s]);
    for (const s of APPOINTMENT_STATUSES) expect(nextAppointmentStatuses(s)).toEqual(APPOINTMENT_TRANSITIONS[s]);
  });
});

describe("<StatusUpdateForm>", () => {
  it("offers only the statuses the API allows next", () => {
    render(<StatusUpdateForm idPrefix="o1" allowed={nextOrderStatuses("shipped")} label={orderLabel} onSubmit={vi.fn()} />);
    expect(optionLabels()).toEqual(["Delivered"]);
  });

  it("does not offer the current status or a way back", () => {
    render(<StatusUpdateForm idPrefix="o2" allowed={nextOrderStatuses("pending")} label={orderLabel} onSubmit={vi.fn()} />);
    expect(optionLabels()).toEqual(["Confirmed", "Packing", "Cancelled"]);
  });

  it("shows 'No further changes' for final states", () => {
    for (const status of ["completed", "cancelled"] as const) {
      const { unmount } = render(<StatusUpdateForm idPrefix={`f-${status}`} allowed={nextOrderStatuses(status)} label={orderLabel} onSubmit={vi.fn()} />);
      expect(screen.getByText(/no further changes/i)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /update status/i })).not.toBeInTheDocument();
      unmount();
    }
    render(<StatusUpdateForm idPrefix="a-done" allowed={nextAppointmentStatuses("completed")} label={apptLabel} onSubmit={vi.fn()} />);
    expect(screen.getByText(/no further changes/i)).toBeInTheDocument();
  });

  it("submits the chosen status with the optional note", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<StatusUpdateForm idPrefix="a1" allowed={nextAppointmentStatuses("confirmed")} label={apptLabel} onSubmit={onSubmit} />);
    expect(optionLabels()).toEqual(["In the bay", "Cancelled"]);
    await user.selectOptions(screen.getByLabelText("New status"), "Cancelled");
    await user.type(screen.getByLabelText(/note/i), "Customer called");
    await user.click(screen.getByRole("button", { name: /update status/i }));
    expect(onSubmit).toHaveBeenCalledWith("cancelled", "Customer called");
  });

  it("speaks Thai", () => {
    renderWithIntl(<StatusUpdateForm idPrefix="th" allowed={nextOrderStatuses("shipped")} label={orderLabel} onSubmit={vi.fn()} />, { locale: "th" });
    expect(screen.getByLabelText("สถานะใหม่")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "อัปเดตสถานะ" })).toBeInTheDocument();
  });
});
