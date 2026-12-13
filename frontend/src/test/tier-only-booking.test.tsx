import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "./renderWithProviders";
import { EventBookingPage } from "../pages/events/id/EventBookingPage";
import * as eventsApi from "../api/events";
import type { EventItem } from "../types/api";

vi.mock("../api/events", async () => {
  const actual =
    await vi.importActual<typeof import("../api/events")>("../api/events");
  return {
    ...actual,
    fetchEventById: vi.fn(),
    fetchEventSeats: vi.fn(),
    bookTicketsApi: vi.fn(),
  };
});

const futureIso = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

const mockShowtime = {
  id: "st-conc-1",
  eventId: "evt-conc-1",
  dateTime: futureIso,
  label: "Main Show",
  seatsAvailable: 150,
};

const mockTierEvent: EventItem = {
  id: "evt-conc-1",
  eventCode: "CONC-2027-01",
  name: "Neon Sounds Festival",
  description: "Electronic showcase",
  venue: "Horizon Arena",
  category: "CONCERT",
  seatingMode: "TIER_ONLY",
  imageUrl: null,
  dateTime: futureIso,
  ticketPrice: 45,
  totalSeats: 150,
  seatsAvailable: 150,
  showtimeSlots: [mockShowtime],
};

const mockTiers = [
  {
    id: "tier-front",
    eventId: "evt-conc-1",
    showtimeId: "st-conc-1",
    name: "Front",
    price: 85,
    capacity: 50,
    seatsAvailable: 12,
    sortOrder: 0,
  },
  {
    id: "tier-back",
    eventId: "evt-conc-1",
    showtimeId: "st-conc-1",
    name: "Back",
    price: 45,
    capacity: 100,
    seatsAvailable: 0,
    sortOrder: 1,
  },
];

describe("TIER_ONLY Booking Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("renders tier cards with prices and remaining seats, disables sold-out tiers, and books tier tickets", async () => {
    localStorage.setItem("tada_auth_token", "fake-jwt");
    localStorage.setItem(
      "tada_auth_user",
      JSON.stringify({
        id: "user-1",
        name: "Alice",
        email: "alice@example.com",
        role: "USER",
      }),
    );

    vi.mocked(eventsApi.fetchEventById).mockResolvedValue(mockTierEvent);
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue({
      showtime: mockShowtime,
      tiers: mockTiers,
      seats: [],
    } as never);
    vi.mocked(eventsApi.bookTicketsApi).mockResolvedValue({
      id: "bk-tier-1",
      userId: "user-1",
      eventId: "evt-conc-1",
      showtimeId: "st-conc-1",
      tickets: 2,
      totalPrice: 170,
      status: "CONFIRMED",
      bookedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      event: mockTierEvent,
    });

    renderWithProviders(
      <Routes>
        <Route path="/events/:id/book" element={<EventBookingPage />} />
      </Routes>,
      { initialEntries: ["/events/evt-conc-1/book"] },
    );

    expect(await screen.findByText("Front")).toBeInTheDocument();
    expect(screen.getByText(/12 left/i)).toBeInTheDocument();

    const backTierBtn = screen.getByRole("button", { name: /Back/i });
    expect(backTierBtn).toBeDisabled();

    const frontTierBtn = screen.getByRole("button", { name: /Front/i });
    await userEvent.click(frontTierBtn);

    const qtyInput = screen.getByLabelText(/Ticket quantity/i);
    fireEvent.change(qtyInput, { target: { value: "2" } });

    const bookBtn = screen.getByRole("button", { name: /Confirm booking/i });
    await userEvent.click(bookBtn);

    await waitFor(() => {
      expect(eventsApi.bookTicketsApi).toHaveBeenCalledWith("evt-conc-1", {
        showtimeId: "st-conc-1",
        tierId: "tier-front",
        tickets: 2,
      });
    });

    expect(await screen.findByText(/Booking confirmed/i)).toBeInTheDocument();
  });
});
