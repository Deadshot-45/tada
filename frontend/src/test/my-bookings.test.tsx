import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "./renderWithProviders";
import { MyBookingsPage } from "../pages/bookings/MyBookingsPage";
import * as bookingsApi from "../api/bookings";
import type { BookingItem } from "../types/api";

vi.mock("../api/bookings", async () => {
  const actual =
    await vi.importActual<typeof import("../api/bookings")>("../api/bookings");
  return {
    ...actual,
    fetchMyBookings: vi.fn(),
    fetchMyBookingsPage: vi.fn(),
    cancelBookingApi: vi.fn(),
  };
});

const futureIso = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

describe("MyBookingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays seat labels, bookedAt timestamp, and cancels eligible confirmed bookings", async () => {
    const confirmedBooking: BookingItem = {
      id: "bk-1",
      userId: "u-1",
      eventId: "evt-1",
      tickets: 2,
      totalPrice: 100,
      status: "CONFIRMED",
      showtimeId: "show-1",
      showtime: {
        id: "show-1",
        eventId: "evt-1",
        dateTime: "2027-01-20T19:30:00.000Z",
        label: "07:30 PM (Finals)",
        seatsAvailable: 98,
      },
      tier: {
        id: "tier-vip",
        eventId: "evt-1",
        showtimeId: "show-1",
        name: "VIP",
        price: 50,
        capacity: 100,
        seatsAvailable: 98,
        sortOrder: 0,
      },
      bookedAt: "2026-12-12T10:00:00.000Z",
      createdAt: "2026-12-12T10:00:00.000Z",
      event: {
        id: "evt-1",
        eventCode: "CONC-1",
        name: "Neon Sounds",
        description: null,
        venue: "Horizon Arena",
        category: "CONCERT",
        imageUrl: null,
        dateTime: futureIso,
        ticketPrice: 50,
        totalSeats: 100,
        seatsAvailable: 98,
      },
      bookedSeats: [
        {
          id: "bs-1",
          bookingId: "bk-1",
          eventId: "evt-1",
          seatId: "s-1",
          seat: {
            id: "s-1",
            eventId: "evt-1",
            rowLabel: "A",
            seatNumber: 1,
            price: 50,
            status: "BOOKED",
            heldByUserId: null,
            holdExpiresAt: null,
          },
        },
        {
          id: "bs-2",
          bookingId: "bk-1",
          eventId: "evt-1",
          seatId: "s-2",
          seat: {
            id: "s-2",
            eventId: "evt-1",
            rowLabel: "A",
            seatNumber: 2,
            price: 50,
            status: "BOOKED",
            heldByUserId: null,
            holdExpiresAt: null,
          },
        },
      ],
    };

    const pastBooking: BookingItem = {
      ...confirmedBooking,
      id: "bk-2",
      event: {
        ...confirmedBooking.event,
        id: "evt-2",
        name: "Past Show",
        dateTime: pastIso,
      },
      showtime: {
        ...confirmedBooking.showtime!,
        eventId: "evt-2",
        dateTime: pastIso,
      },
      bookedSeats: [],
    };

    vi.mocked(bookingsApi.fetchMyBookingsPage).mockResolvedValue({
      bookings: [confirmedBooking, pastBooking],
      pagination: { page: 1, limit: 10, total: 2, totalPages: 1, hasMore: false },
    });
    vi.mocked(bookingsApi.cancelBookingApi).mockResolvedValue({
      ...confirmedBooking,
      status: "CANCELLED",
      cancelledAt: new Date().toISOString(),
    });

    renderWithProviders(<MyBookingsPage />);

    expect(await screen.findByText("Neon Sounds")).toBeInTheDocument();
    expect(
      screen.getAllByText(/07:30 PM \(Finals\)/).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/A1, A2/)).toBeInTheDocument();
    expect(screen.getAllByText(/Booked:/i).length).toBeGreaterThanOrEqual(1);

    const cancelBtn = screen.getAllByRole("button", {
      name: /Cancel Booking/i,
    })[0];
    const endedBtn = screen.getByRole("button", { name: /Event Ended/i });
    expect(cancelBtn).toBeEnabled();
    expect(endedBtn).toBeDisabled();

    await userEvent.click(
      screen.getAllByRole("button", { name: /View ticket details/i })[0],
    );
    expect(
      await screen.findByRole("dialog", { name: /Neon Sounds ticket/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /QR code for booking bk-1/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/VIP/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Horizon Arena/).length).toBeGreaterThanOrEqual(
      1,
    );

    await userEvent.keyboard("{Escape}");
    await userEvent.click(cancelBtn);

    expect(await screen.findByText(/Cancel booking\?/i)).toBeInTheDocument();
    expect(bookingsApi.cancelBookingApi).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /Keep booking/i }));
    expect(bookingsApi.cancelBookingApi).not.toHaveBeenCalled();

    await userEvent.click(cancelBtn);
    const confirmCancelBtn = await screen.findByRole("button", {
      name: /Confirm cancellation/i,
    });
    await userEvent.click(confirmCancelBtn);

    await waitFor(() => {
      expect(bookingsApi.cancelBookingApi).toHaveBeenCalledWith("bk-1");
    });
  });
});
