import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BAYS_PER_SLOT, TIME_SLOTS, type Appointment, type DayAvailability, type Profile } from "@fixxy/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/routing";
import { MESSAGES } from "@/i18n/messages";
import { configureApiAuth } from "@/lib/api";
import { renderWithIntl } from "@/test/intl";
import { AuthContext, type AuthApi } from "@/lib/auth-context";
import { BookingWizard } from "./BookingWizard";

// 2026-12-03 is a Thursday; 2026-12-06 is a Sunday.
const TODAY = "2026-12-03";

const profile: Profile = {
  id: "u1",
  email: "somchai@example.com",
  fullName: "Somchai Jaidee",
  phone: "0812345678",
  role: "customer",
  createdAt: "2026-01-01T00:00:00Z",
};

function auth(over: Partial<AuthApi> = {}): AuthApi {
  return {
    configured: true,
    status: "signed-in",
    user: { id: "u1", email: profile.email },
    profile,
    profileError: null,
    isAdmin: false,
    signIn: async () => {},
    signUp: async () => {},
    signInWithGoogle: async () => {},
    resetPassword: async () => {},
    signOut: async () => {},
    setProfile: () => {},
    refreshProfile: async () => {},
    ...over,
  };
}

/** remaining bays by time; anything not listed has all bays free. */
function day(date: string, remaining: Record<string, number>, closed = false): DayAvailability {
  return {
    date,
    closed,
    slots: TIME_SLOTS.map((time) => {
      const left = closed ? 0 : (remaining[time] ?? BAYS_PER_SLOT);
      return { time, remaining: left, available: left > 0 };
    }),
  };
}

const appointment: Appointment = {
  id: "a1",
  code: "BK-7Q2M4D",
  userId: "u1",
  customerName: "Somchai Jaidee",
  customerEmail: profile.email,
  customerPhone: "0812345678",
  serviceSlug: "brake",
  vehicle: "Mazda RX-7 1998",
  date: TODAY,
  timeSlot: "09:00",
  message: "",
  status: "pending",
  timeline: [{ status: "pending", at: "2026-12-03T02:00:00Z", note: null }],
  createdAt: "2026-12-03T02:00:00Z",
  updatedAt: "2026-12-03T02:00:00Z",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

interface Mock {
  availability: DayAvailability;
  post: () => Response;
}

const fetchMock = vi.fn();
let state: Mock;

function availabilityCalls() {
  return fetchMock.mock.calls.filter(([url]) => String(url).includes("/appointments/availability"));
}
function postCalls() {
  return fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "POST");
}

beforeEach(() => {
  fetchMock.mockReset();
  state = { availability: day(TODAY, { "10:00": 1, "11:00": 0 }), post: () => json(appointment, 201) };
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (String(url).includes("/appointments/availability")) {
      const date = new URL(String(url)).searchParams.get("date") ?? TODAY;
      return json({ ...state.availability, date });
    }
    if (String(url).endsWith("/appointments") && init?.method === "POST") return state.post();
    return json({ statusCode: 404, message: "Not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  configureApiAuth(async () => "test-token");
});

function renderWizard(ctx: AuthApi = auth(), today = TODAY, locale: Locale = "en") {
  const user = userEvent.setup();
  renderWithIntl(
    <AuthContext.Provider value={ctx}>
      <BookingWizard today={today} />
    </AuthContext.Provider>,
    { locale },
  );
  return user;
}

/** Walk to the time step with the brake service chosen. */
async function toTimeStep(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("radio", { name: /Brake Repair/ }));
  await user.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("radio", { name: /^09:00/ });
}

async function fillVehicle(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Vehicle/), "Mazda RX-7 1998");
}

describe("BookingWizard slot handling", () => {
  it("needs a service before it lets you continue", () => {
    renderWizard();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  it("loads live availability for the first open day and shows remaining bays", async () => {
    const user = renderWizard();
    await toTimeStep(user);

    expect(availabilityCalls()).toHaveLength(1);
    expect(String(availabilityCalls()[0]?.[0])).toContain(`/appointments/availability?date=${TODAY}`);

    expect(screen.getByRole("radio", { name: "09:00, 2 bays free" })).toBeEnabled();
    expect(screen.getByRole("radio", { name: "10:00, 1 bay left" })).toBeEnabled();
    expect(screen.getByRole("radio", { name: "11:00, Full" })).toBeDisabled();
  });

  it("refetches when another day is picked and keeps Sundays unselectable", async () => {
    const user = renderWizard();
    await toTimeStep(user);
    expect(screen.getByRole("radio", { name: /Sun 6 Dec, closed/ })).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: /Fri 4 Dec/ }));
    await waitFor(() => expect(availabilityCalls()).toHaveLength(2));
    expect(String(availabilityCalls()[1]?.[0])).toContain("date=2026-12-04");
  });

  it("preselects the next open day when today is a Sunday", async () => {
    const user = renderWizard(auth(), "2026-12-06");
    await user.click(screen.getByRole("radio", { name: /Brake Repair/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(availabilityCalls()).toHaveLength(1));
    expect(String(availabilityCalls()[0]?.[0])).toContain("date=2026-12-07");
  });

  it("books a slot and shows the job ticket with the booking code", async () => {
    const user = renderWizard();
    await toTimeStep(user);
    await user.click(screen.getByRole("radio", { name: /^09:00/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByLabelText(/^Your name/)).toHaveValue("Somchai Jaidee"); // prefilled from the profile
    await fillVehicle(user);
    await user.click(screen.getByRole("button", { name: /send booking request/i }));

    expect(await screen.findByTestId("booking-code")).toHaveTextContent("BK-7Q2M4D");
    expect(screen.getByRole("heading", { name: /request sent/i })).toBeInTheDocument();
    expect(screen.getByText("Requested")).toBeInTheDocument();

    // Exactly the contract fields, with the Firebase ID token as Bearer.
    expect(postCalls()).toHaveLength(1);
    const [, init] = postCalls()[0]!;
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({
      customerName: "Somchai Jaidee",
      customerPhone: "0812345678",
      serviceSlug: "brake",
      vehicle: "Mazda RX-7 1998",
      date: TODAY,
      timeSlot: "09:00",
    });
    expect(((init as RequestInit).headers as Record<string, string>).Authorization).toBe("Bearer test-token");
  });

  it("on 409 (slot just filled) goes back to the time step, refreshes slots and explains", async () => {
    const user = renderWizard();
    await toTimeStep(user);
    await user.click(screen.getByRole("radio", { name: "10:00, 1 bay left" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillVehicle(user);

    // Someone else takes the last bay before we send.
    state.post = () => json({ statusCode: 409, message: "That time slot is full." }, 409);
    state.availability = day(TODAY, { "10:00": 0, "11:00": 0 });
    const before = availabilityCalls().length;

    await user.click(screen.getByRole("button", { name: /send booking request/i }));

    expect(await screen.findByText(/someone else just booked that time/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /pick a day and a time/i })).toBeInTheDocument();

    // Availability was fetched again and 10:00 is now gone and not selected.
    await waitFor(() => expect(availabilityCalls().length).toBeGreaterThan(before));
    const slot = await screen.findByRole("radio", { name: "10:00, Full" });
    expect(slot).toBeDisabled();
    expect(slot).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(screen.queryByTestId("booking-code")).not.toBeInTheDocument();

    // And a free slot can still be booked afterwards.
    state.post = () => json(appointment, 201);
    await user.click(screen.getByRole("radio", { name: /^09:00/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: /send booking request/i }));
    expect(await screen.findByTestId("booking-code")).toHaveTextContent("BK-7Q2M4D");
  });

  it("on a 409 about a per-customer limit (slot still free) stays on the form and shows the server message", async () => {
    const user = renderWizard();
    await toTimeStep(user);
    await user.click(screen.getByRole("radio", { name: /^09:00/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillVehicle(user);
    state.post = () => json({ statusCode: 409, message: "You already have 3 active bookings. Cancel one or wait until it is done." }, 409);
    await user.click(screen.getByRole("button", { name: /send booking request/i }));
    expect(await screen.findByText(/you already have 3 active bookings/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /your vehicle and contact/i })).toBeInTheDocument();
    expect(screen.queryByText(/someone else just booked/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /your account/i })).toHaveAttribute("href", "/en/account?tab=appointments");
  });

  it("shows other API errors on the form and stays on the vehicle step", async () => {
    const user = renderWizard();
    await toTimeStep(user);
    await user.click(screen.getByRole("radio", { name: /^09:00/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillVehicle(user);
    state.post = () => json({ statusCode: 400, message: ["vehicle is too short", "date must be in the future"] }, 400);
    await user.click(screen.getByRole("button", { name: /send booking request/i }));
    expect(await screen.findByText(/vehicle is too short\. date must be in the future/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /your vehicle and contact/i })).toBeInTheDocument();
  });

  it("rejects a phone number the API would refuse, without calling it", async () => {
    const user = renderWizard(auth({ profile: { ...profile, phone: "abc" } }));
    await toTimeStep(user);
    await user.click(screen.getByRole("radio", { name: /^09:00/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillVehicle(user);
    await user.click(screen.getByRole("button", { name: /send booking request/i }));
    expect(await screen.findByText(/6 to 20 digits/i)).toBeInTheDocument();
    expect(postCalls()).toHaveLength(0);
  });

  it("asks signed-out visitors to sign in instead of sending", async () => {
    const user = renderWizard(auth({ status: "signed-out", user: null, profile: null }));
    await toTimeStep(user);
    await user.click(screen.getByRole("radio", { name: /^09:00/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/sign in to send your booking/i, { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send booking request/i })).toBeDisabled();
    expect(postCalls()).toHaveLength(0);
  });

  it("speaks Thai on /th: services, Buddhist-calendar dates, bays and the ticket", async () => {
    const user = renderWizard(auth(), TODAY, "th");
    expect(screen.getByRole("heading", { name: "ต้องการบริการอะไร" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: new RegExp(MESSAGES.th.services.brake.title.slice(0, 6)) }));
    await user.click(screen.getByRole("button", { name: "ถัดไป" }));

    expect(await screen.findByRole("radio", { name: "09:00, ว่าง 2 ช่อง" })).toBeEnabled();
    expect(screen.getByRole("radio", { name: "10:00, เหลือ 1 ช่อง" })).toBeEnabled();
    expect(screen.getByRole("radio", { name: "11:00, เต็ม" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /3 ธ.ค., วันนี้/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /6 ธ.ค., ปิด/ })).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: /^09:00/ }));
    await user.click(screen.getByRole("button", { name: "ถัดไป" }));
    await user.type(screen.getByRole("textbox", { name: /^รถยนต์/ }), "Mazda RX-7 1998");
    await user.click(screen.getByRole("button", { name: "ส่งคำขอจอง" }));

    expect(await screen.findByTestId("booking-code")).toHaveTextContent("BK-7Q2M4D");
    expect(screen.getByRole("heading", { name: "ส่งคำขอแล้ว" })).toBeInTheDocument();
    expect(screen.getByText("Booking code")).toBeInTheDocument();
    expect(screen.getByText(MESSAGES.th.status.appointment.pending)).toBeInTheDocument();
    expect(screen.getByText("พฤหัส 3 ธ.ค.")).toBeInTheDocument();
  });

  it("shows an error with a retry when availability can't be loaded", async () => {
    fetchMock.mockImplementation(async () => {
      throw new TypeError("Failed to fetch");
    });
    const user = renderWizard();
    await user.click(screen.getByRole("radio", { name: /Brake Repair/ }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/can't reach the fixxy server/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
