import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Appointment } from "@fixxy/shared";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "@/lib/toast-context";
import { renderWithIntl } from "@/test/intl";
import { AppointmentsManagerRow } from "@/components/admin/AppointmentsManager";
import { AppointmentCard } from "./AppointmentCard";

// What the API returns for a booking written by the old Vue app.
const legacy = {
  id: "Xk9ZpQ2mLwV8aBcD3eFg",
  code: "BK-OLD123",
  userId: "uidFromFirebase",
  customerName: "",
  customerEmail: "old@example.com",
  customerPhone: "",
  serviceSlug: "" as unknown as Appointment["serviceSlug"],
  vehicle: "",
  date: "2025-06-02",
  timeSlot: "Morning (9-12)",
  message: "",
  status: "pending",
  timeline: undefined as unknown as Appointment["timeline"],
  createdAt: "2025-05-30T03:00:00Z",
  updatedAt: "2025-05-30T03:00:00Z",
} satisfies Appointment;

describe("legacy appointments", () => {
  it("the account card shows what exists and says what is missing", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ToastProvider>
        <ul>
          <AppointmentCard appointment={legacy} onChange={() => {}} />
        </ul>
      </ToastProvider>,
    );
    expect(screen.getByText("Service to be confirmed")).toBeInTheDocument();
    expect(screen.getByText(/Mon 2 Jun, Morning \(9-12\)/)).toBeInTheDocument();
    expect(screen.getByText(/Vehicle not given/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByText("No phone number")).toBeInTheDocument();
    expect(screen.getByText(/made on our old site/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/undefined|null/);
  });

  it("the admin row copes the same way and falls back to the email for the customer", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ToastProvider>
        <ul>
          <AppointmentsManagerRow appointment={legacy} onChange={() => {}} />
        </ul>
      </ToastProvider>,
    );
    expect(screen.getByText(/Mon 2 Jun, Morning \(9-12\)/)).toBeInTheDocument();
    expect(screen.getByText(/old@example.com, Vehicle not given/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByText(/made on the old site/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /update status/i })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/undefined|null/);
  });

  it("the account card speaks Thai on /th", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ToastProvider>
        <ul>
          <AppointmentCard appointment={{ ...legacy, status: "confirmed" }} onChange={() => {}} />
        </ul>
      </ToastProvider>,
      { locale: "th" },
    );
    expect(screen.getByText("รอยืนยันบริการ")).toBeInTheDocument();
    expect(screen.getByText(/จันทร์ 2 มิ\.ย\., Morning \(9-12\)/)).toBeInTheDocument();
    expect(screen.getByText(/ไม่ได้ระบุรถยนต์/)).toBeInTheDocument();
    expect(screen.getAllByText("ยืนยันแล้ว").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByText("ไม่มีเบอร์โทร")).toBeInTheDocument();
    expect(screen.getByText(/30 พ\.ค\. 2568/)).toBeInTheDocument(); // Buddhist year
    expect(screen.getByRole("button", { name: "ยกเลิกนัดหมาย" })).toBeInTheDocument();
  });
});
