import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { ApiError } from "../api/client";
import * as eventsApi from "../api/events";
import { EventBookingPage } from "../pages/events/id/EventBookingPage";
import { EventDetailPage } from "../pages/events/details/EventDetailPage";
import { renderWithProviders } from "./renderWithProviders";
import type { EventItem, SeatItem, ShowtimeRecord } from "../types/api";

vi.mock("../api/events", async () => {
  const actual =
    await vi.importActual<typeof import("../api/events")>("../api/events");
  return {
    ...actual,
    fetchEventById: vi.fn(),
    fetchEventSeats: vi.fn(),
    holdSeatsApi: vi.fn(),
    bookTicketsApi: vi.fn(),
  };
});

const future = (days: number, hour = 18): string => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const baseEvent: EventItem = {
  id: "evt-adaptive",
  eventCode: "ADAPT-1",
  name: "Adaptive Event",
  description: null,
  venue: "Test Hall",
  category: "MOVIE",
  imageUrl: null,
  dateTime: future(2),
  ticketPrice: 25,
  totalSeats: 3,
  seatsAvailable: 3,
  showtimeSlots: [],
};

const userToken = (): void => {
  localStorage.setItem("tada_auth_token", "fake-jwt");
  localStorage.setItem(
    "tada_auth_user",
    JSON.stringify({
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      role: "USER",
    }),
  );
};

const renderBookingPage = (): void => {
  renderWithProviders(
    <Routes>
      <Route path="/events/:id/book" element={<EventBookingPage />} />
    </Routes>,
    { initialEntries: ["/events/evt-adaptive/book"] },
  );
};

const renderEventDetailPage = (): void => {
  renderWithProviders(
    <Routes>
      <Route path="/events/:id" element={<EventDetailPage />} />
      <Route path="/events/:id/book" element={<EventBookingPage />} />
    </Routes>,
    { initialEntries: ["/events/evt-adaptive"] },
  );
};

describe("adaptive event booking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("switches dates and showtimes, fetches that slot's seats, and clears the previous selection", async () => {
    const slots: ShowtimeRecord[] = [
      {
        id: "slot-1",
        eventId: baseEvent.id,
        dateTime: future(2, 17),
        label: "05:00 PM (2D)",
        seatsAvailable: 2,
      },
      {
        id: "slot-2",
        eventId: baseEvent.id,
        dateTime: future(2, 20),
        label: "08:00 PM (2D)",
        seatsAvailable: 2,
      },
      {
        id: "slot-3",
        eventId: baseEvent.id,
        dateTime: future(3, 18),
        label: "06:00 PM (IMAX)",
        seatsAvailable: 1,
      },
      {
        id: "slot-4",
        eventId: baseEvent.id,
        dateTime: future(3, 21),
        label: "09:00 PM (IMAX)",
        seatsAvailable: 1,
      },
    ];
    const seatFor = (
      showtimeId: string,
      id: string,
      rowLabel: string,
    ): SeatItem => ({
      id,
      eventId: baseEvent.id,
      showtimeId,
      rowLabel,
      seatNumber: 1,
      price: 25,
      status: "AVAILABLE",
      heldByUserId: null,
      holdExpiresAt: null,
    });
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue({
      ...baseEvent,
      seatingMode: "SEAT_MAP",
      showtimeSlots: slots,
    } as EventItem);
    vi.mocked(eventsApi.fetchEventSeats).mockImplementation(
      async (_eventId, showtimeId) => ({
        showtime: slots.find((slot) => slot.id === showtimeId)!,
        seats: [
          seatFor(
            showtimeId,
            `seat-${showtimeId}`,
            showtimeId === "slot-1" ? "A" : "B",
          ),
        ],
      }),
    );
    userToken();
    renderBookingPage();

    await userEvent.click(
      await screen.findByRole("button", { name: /05:00 PM/i }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Choose seats/i }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /Row A Seat 1 - Available/i }),
    );
    expect(
      screen.getByRole("button", {
        name: /Hold & Checkout|Proceed to Checkout/i,
      }),
    ).toBeEnabled();

    await userEvent.keyboard("{Escape}");
    const secondDay = new Date(slots[2].dateTime).toLocaleDateString(
      undefined,
      { day: "2-digit" },
    );
    await userEvent.click(screen.getByText(secondDay).closest("button")!);
    await userEvent.click(screen.getByRole("button", { name: /06:00 PM/i }));
    await userEvent.click(
      screen.getByRole("button", { name: /Choose seats/i }),
    );

    await waitFor(() =>
      expect(eventsApi.fetchEventSeats).toHaveBeenCalledWith(
        baseEvent.id,
        "slot-3",
      ),
    );
    expect(
      await screen.findByRole("button", { name: /Row B Seat 1 - Available/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Row A Seat 1/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Select Seats/i }),
    ).toBeDisabled();
  });

  it("books tier-only tickets with the selected tier and a quantity capped at availability", async () => {
    const showtime: ShowtimeRecord = {
      id: "tier-slot",
      eventId: baseEvent.id,
      dateTime: future(2),
      label: "07:00 PM",
      seatsAvailable: 5,
    };
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue({
      ...baseEvent,
      seatingMode: "TIER_ONLY",
      category: "CONCERT",
      showtimeSlots: [showtime],
    } as EventItem);
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue({
      showtime,
      seats: [],
      tiers: [
        {
          id: "tier-front",
          eventId: baseEvent.id,
          showtimeId: showtime.id,
          name: "Front",
          price: 100,
          capacity: 2,
          seatsAvailable: 2,
          sortOrder: 0,
        },
        {
          id: "tier-middle",
          eventId: baseEvent.id,
          showtimeId: showtime.id,
          name: "Middle",
          price: 70,
          capacity: 3,
          seatsAvailable: 3,
          sortOrder: 1,
        },
        {
          id: "tier-back",
          eventId: baseEvent.id,
          showtimeId: showtime.id,
          name: "Back",
          price: 40,
          capacity: 0,
          seatsAvailable: 0,
          sortOrder: 2,
        },
      ],
    } as never);
    vi.mocked(eventsApi.bookTicketsApi).mockResolvedValue({
      id: "booking-tier",
      userId: "user-1",
      eventId: baseEvent.id,
      showtimeId: showtime.id,
      tickets: 2,
      totalPrice: 200,
      status: "CONFIRMED",
      bookedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      event: baseEvent,
    });
    userToken();
    renderBookingPage();

    const frontTier = await screen.findByRole("button", {
      name: /Front.*\$100.*2 left/i,
    });
    expect(
      screen.getByRole("button", { name: /Back.*\$40.*Sold out/i }),
    ).toBeDisabled();
    await userEvent.click(frontTier);
    const quantity = screen.getByRole("spinbutton", {
      name: /ticket quantity/i,
    });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, "8");
    expect(quantity).toHaveValue(2);
    expect(screen.getByText("$200.00")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /Confirm booking.*\$200/i }),
    );

    await waitFor(() => {
      expect(eventsApi.bookTicketsApi).toHaveBeenCalledWith(baseEvent.id, {
        showtimeId: showtime.id,
        tierId: "tier-front",
        tickets: 2,
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      /booking confirmed/i,
    );
    expect(
      screen.getByRole("link", { name: /View bookings/i }),
    ).toBeInTheDocument();
  });

  it("navigates from event details to /events/:id/book to choose ticket tiers", async () => {
    userToken();
    const showtime: ShowtimeRecord = {
      id: "tier-slot",
      eventId: baseEvent.id,
      dateTime: future(2),
      label: "07:00 PM",
      seatsAvailable: 3,
    };
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue({
      ...baseEvent,
      seatingMode: "TIER_ONLY",
      category: "CONCERT",
      showtimeSlots: [showtime],
      seatTiers: [
        {
          name: "VIP",
          seats: 1,
          price: 120,
          description: "Front-row access",
          perks: ["Fast entry"],
        },
        {
          name: "Normal",
          seats: 2,
          price: 60,
          description: "General admission",
          perks: [],
        },
      ],
    });
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue({
      showtime,
      seats: [],
      tiers: [
        {
          id: "vip",
          eventId: baseEvent.id,
          showtimeId: showtime.id,
          name: "VIP",
          price: 120,
          capacity: 1,
          seatsAvailable: 1,
          sortOrder: 0,
        },
        {
          id: "normal",
          eventId: baseEvent.id,
          showtimeId: showtime.id,
          name: "Normal",
          price: 60,
          capacity: 2,
          seatsAvailable: 2,
          sortOrder: 1,
        },
        {
          id: "food",
          eventId: baseEvent.id,
          showtimeId: showtime.id,
          name: "With Food",
          price: 90,
          capacity: 1,
          seatsAvailable: 1,
          sortOrder: 2,
        },
      ],
    } as never);
    renderEventDetailPage();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Adaptive Event" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Choose your ticket tier" }),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: /Book tickets/i }),
    );

    expect(
      await screen.findByRole("heading", { name: "Choose your ticket tier" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /VIP.*\$120.*1 left/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Normal.*\$60.*2 left/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /With Food.*\$90.*1 left/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Front-row access")).toBeInTheDocument();
    expect(screen.getByText("Fast entry")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Choose seats/i }),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: /Normal.*\$60/i }),
    );
    expect(
      screen.getByRole("button", { name: /Confirm booking.*\$60/i }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /VIP.*\$120/i }));
    expect(
      screen.getByRole("button", { name: /Confirm booking.*\$120/i }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /With Food.*\$90/i }),
    );
    expect(
      screen.getByRole("button", { name: /Confirm booking.*\$90/i }),
    ).toBeInTheDocument();
  });

  it("disables past and sold-out slots", async () => {
    const slots: ShowtimeRecord[] = [
      {
        id: "past-slot",
        eventId: baseEvent.id,
        dateTime: new Date(Date.now() - 60_000).toISOString(),
        label: "10:00 AM",
        seatsAvailable: 2,
      },
      {
        id: "active-slot",
        eventId: baseEvent.id,
        dateTime: future(0, new Date().getHours() + 2),
        label: "08:00 PM",
        seatsAvailable: 2,
      },
      {
        id: "full-slot",
        eventId: baseEvent.id,
        dateTime: future(2),
        label: "06:00 PM",
        seatsAvailable: 0,
      },
    ];
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue({
      ...baseEvent,
      seatingMode: "SEAT_MAP",
      showtimeSlots: slots,
    } as EventItem);
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue({
      showtime: slots[1],
      seats: [],
    });
    userToken();
    renderBookingPage();

    expect(
      await screen.findByRole("button", { name: /10:00 AM.*Ended/i }),
    ).toBeDisabled();
    const secondDay = new Date(slots[2].dateTime).toLocaleDateString(
      undefined,
      { day: "2-digit" },
    );
    await userEvent.click(screen.getByText(secondDay).closest("button")!);
    expect(
      screen.getByRole("button", { name: /06:00 PM.*Sold Out/i }),
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole("button", { name: /06:00 PM.*Sold Out/i }),
    );
    expect(eventsApi.fetchEventSeats).not.toHaveBeenCalled();
  });

  it("shows a clear conflict message when a tier sells out during booking", async () => {
    const showtime: ShowtimeRecord = {
      id: "tier-slot",
      eventId: baseEvent.id,
      dateTime: future(2),
      label: "07:00 PM",
      seatsAvailable: 3,
    };
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue({
      ...baseEvent,
      seatingMode: "TIER_ONLY",
      category: "CONCERT",
      showtimeSlots: [showtime],
    } as EventItem);
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue({
      showtime,
      seats: [],
      tiers: [
        {
          id: "tier-front",
          eventId: baseEvent.id,
          showtimeId: showtime.id,
          name: "Front",
          price: 50,
          capacity: 3,
          seatsAvailable: 3,
          sortOrder: 0,
        },
      ],
    } as never);
    vi.mocked(eventsApi.bookTicketsApi).mockRejectedValue(
      new ApiError(409, "Tier sold out while booking"),
    );
    userToken();
    renderBookingPage();

    await userEvent.click(
      await screen.findByRole("button", { name: /Front.*\$50.*3 left/i }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Confirm booking/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tier sold out while booking",
    );
  });

  it("shows sports seat positions with tier prices and holds a mixed-tier selection", async () => {
    const showtime: ShowtimeRecord = {
      id: "sports-slot",
      eventId: baseEvent.id,
      dateTime: future(2),
      label: "07:00 PM",
      seatsAvailable: 2,
    };
    const sportsEvent = {
      ...baseEvent,
      category: "SPORTS",
      seatingMode: "SEAT_MAP" as const,
      showtimeSlots: [showtime],
      seatTiers: [
        { name: "Ringside", seats: 1, price: 150 },
        { name: "Upper Tier", seats: 1, price: 40 },
      ],
    };
    const seats: SeatItem[] = [
      {
        id: "ring-a1",
        eventId: baseEvent.id,
        showtimeId: showtime.id,
        rowLabel: "A",
        seatNumber: 1,
        price: null,
        tierId: "ring",
        tier: { id: "ring", name: "Ringside", price: 150 },
        status: "AVAILABLE",
        heldByUserId: null,
        holdExpiresAt: null,
      },
      {
        id: "upper-z1",
        eventId: baseEvent.id,
        showtimeId: showtime.id,
        rowLabel: "Z",
        seatNumber: 1,
        price: 40,
        tierId: "upper",
        tier: { id: "upper", name: "Upper Tier", price: 40 },
        status: "AVAILABLE",
        heldByUserId: null,
        holdExpiresAt: null,
      },
      {
        id: "upper-z2",
        eventId: baseEvent.id,
        showtimeId: showtime.id,
        rowLabel: "Z",
        seatNumber: 2,
        price: 40,
        tierId: "upper",
        tier: { id: "upper", name: "Upper Tier", price: 40 },
        status: "BOOKED",
        heldByUserId: null,
        holdExpiresAt: null,
      },
    ];
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue(
      sportsEvent as EventItem,
    );
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue({
      showtime,
      seats,
      tiers: [],
    });
    const expiry = new Date(Date.now() + 300_000).toISOString();
    vi.mocked(eventsApi.holdSeatsApi).mockResolvedValue([
      {
        ...seats[0],
        status: "HELD",
        heldByUserId: "user-1",
        holdExpiresAt: expiry,
      },
      {
        ...seats[1],
        status: "HELD",
        heldByUserId: "user-1",
        holdExpiresAt: expiry,
      },
    ]);
    vi.mocked(eventsApi.bookTicketsApi).mockResolvedValue({
      id: "sports-booking",
      userId: "user-1",
      eventId: baseEvent.id,
      showtimeId: showtime.id,
      tickets: 2,
      totalPrice: 190,
      status: "CONFIRMED",
      bookedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      event: sportsEvent as EventItem,
    });
    userToken();
    renderBookingPage();

    await userEvent.click(
      await screen.findByRole("button", { name: /07:00 PM/i }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /Choose seats/i }),
    );
    await userEvent.click(
      await screen.findByRole("button", {
        name: /Row A Seat 1 - Available - Ringside \$150/i,
      }),
    );
    await userEvent.click(
      screen.getByRole("button", {
        name: /Row Z Seat 1 - Available - Upper Tier \$40/i,
      }),
    );
    expect(
      screen.getByRole("button", { name: /Hold & Checkout.*\$190/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /Row Z Seat 2 - Booked/i }),
    ).toBeDisabled();

    await userEvent.click(
      screen.getByRole("button", { name: /Hold & Checkout.*\$190/i }),
    );
    await waitFor(() =>
      expect(eventsApi.holdSeatsApi).toHaveBeenCalledWith(
        baseEvent.id,
        showtime.id,
        ["ring-a1", "upper-z1"],
      ),
    );
  });

  it("keeps a seat selection out of checkout when a concurrent hold conflicts", async () => {
    const showtime: ShowtimeRecord = {
      id: "conflict-slot",
      eventId: baseEvent.id,
      dateTime: future(2),
      label: "07:00 PM",
      seatsAvailable: 1,
    };
    const seat: SeatItem = {
      id: "seat-conflict",
      eventId: baseEvent.id,
      showtimeId: showtime.id,
      rowLabel: "A",
      seatNumber: 1,
      price: 25,
      status: "AVAILABLE",
      heldByUserId: null,
      holdExpiresAt: null,
    };
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue({
      ...baseEvent,
      seatingMode: "SEAT_MAP",
      showtimeSlots: [showtime],
    });
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue({
      showtime,
      seats: [seat],
    });
    vi.mocked(eventsApi.holdSeatsApi).mockRejectedValue(
      new ApiError(409, "Seat is held by another user"),
    );
    userToken();
    renderBookingPage();

    await userEvent.click(
      await screen.findByRole("button", { name: /07:00 PM/i }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /Choose seats/i }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /Row A Seat 1 - Available/i }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Hold & Checkout/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Seat is held by another user",
    );
    expect(
      screen.queryByRole("heading", { name: "Checkout" }),
    ).not.toBeInTheDocument();
  });
});
