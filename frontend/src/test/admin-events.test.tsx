import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "./renderWithProviders";
import { AdminEventsPage } from "../pages/admin/AdminEventsPage";
import { AdminLayout } from "../components/admin/AdminLayout";
import * as eventsApi from "../api/events";
import * as adminApi from "../api/admin";
import { ApiError } from "../api/client";
import type { EventItem } from "../types/api";

vi.mock("../api/admin", async () => {
  const actual =
    await vi.importActual<typeof import("../api/admin")>("../api/admin");
  return {
    ...actual,
    fetchAdminDashboard: vi.fn(),
  };
});

vi.mock("../api/events", async () => {
  const actual =
    await vi.importActual<typeof import("../api/events")>("../api/events");
  return {
    ...actual,
    fetchEvents: vi.fn(),
    fetchEventsPage: vi.fn(),
    createEventApi: vi.fn(),
    deleteEventApi: vi.fn(),
    addSeatsApi: vi.fn(),
  };
});

const futureIso = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

const existingEvent: EventItem = {
  id: "e-1",
  eventCode: "TECH-2027-01",
  name: "Cloud Summit",
  description: null,
  venue: "Moscone West",
  venueAddress: "800 Howard St, San Francisco, CA",
  category: "TECH",
  imageUrl: null,
  dateTime: futureIso,
  ticketPrice: 120,
  totalSeats: 100,
  seatsAvailable: 80,
};

const pageTwoEvent: EventItem = {
  ...existingEvent,
  id: "e-2",
  eventCode: "CONC-2027-02",
  name: "Indie Night",
  venue: "Union Hall",
  category: "CONCERT",
};

describe("AdminEventsPage Management", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.fetchEvents).mockResolvedValue([existingEvent]);
    vi.mocked(eventsApi.fetchEventsPage).mockResolvedValue({
      events: [existingEvent],
      pagination: {
        page: 1,
        limit: 8,
        total: 1,
        totalPages: 1,
        hasMore: false,
      },
    });
    vi.mocked(adminApi.fetchAdminDashboard).mockResolvedValue({
      window: {
        range: "30d",
        granularity: "daily",
        startDate: futureIso,
        endDate: futureIso,
        timezone: "UTC",
      },
      kpis: {
        totalRevenue: { value: 240, previousValue: 120, changePercent: 100 },
        totalBookings: { value: 2, previousValue: 1, changePercent: 100 },
        totalTicketsSold: { value: 4, previousValue: 2, changePercent: 100 },
        totalEvents: { value: 1, previousValue: null, changePercent: null },
        upcomingEvents: { value: 1, previousValue: null, changePercent: null },
        completedEvents: { value: 0, previousValue: null, changePercent: null },
        cancelledBookings: { value: 0, previousValue: 0, changePercent: 0 },
        totalRegisteredUsers: { value: 5, previousValue: null, changePercent: null },
        availableTickets: { value: 80, previousValue: null, changePercent: null },
        averageBookingValue: { value: 120, previousValue: 120, changePercent: 0 },
      },
      summary: {
        grossBookingValue: 240,
        confirmedPaymentRevenue: 240,
        refundAmount: 0,
        netRevenue: 240,
        paidBookings: 2,
        totalCapacity: 100,
        occupancyPercent: 20,
      },
      timeSeries: [],
      revenueByEvent: [],
      revenueByTier: [],
      revenueByVenue: [],
      topEvents: [],
      upcomingEvents: [],
      recentBookings: [],
    });
  });

  it("renders the admin console sections and loads live Overview KPIs", async () => {
    renderWithProviders(
      <AdminLayout>
        <AdminEventsPage />
      </AdminLayout>,
    );

    expect(screen.getByRole("tab", { name: /Overview/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: /Event Creation/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Events Details/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Venues/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Bookings/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Transactions/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Reports/i })).toBeInTheDocument();
    expect(await screen.findByText("Net Revenue")).toBeInTheDocument();
    expect(screen.getByText("$240.00")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /Event Creation/i }));
    expect(
      await screen.findByRole("heading", { name: /Create New Event/i }),
    ).toBeInTheDocument();
  });

  it("adds seats, deletes an event, and paginates inside Events Details", async () => {
    vi.mocked(eventsApi.fetchEventsPage).mockImplementation(async (_filters, opts) => {
      const page = opts?.page ?? 1;
      return page === 2
        ? {
            events: [pageTwoEvent],
            pagination: { page: 2, limit: 8, total: 9, totalPages: 2, hasMore: false },
          }
        : {
            events: [existingEvent],
            pagination: { page: 1, limit: 8, total: 9, totalPages: 2, hasMore: true },
          };
    });
    vi.mocked(eventsApi.addSeatsApi).mockResolvedValue({
      ...existingEvent,
      totalSeats: 110,
      seatsAvailable: 90,
    });
    vi.mocked(eventsApi.deleteEventApi).mockResolvedValue();

    renderWithProviders(
      <AdminLayout>
        <AdminEventsPage />
      </AdminLayout>,
    );

    await userEvent.click(screen.getByRole("tab", { name: /Events Details/i }));
    expect(await screen.findByText("Cloud Summit")).toBeInTheDocument();

    const addSeatsInput = screen.getByPlaceholderText("+Seats");
    await userEvent.type(addSeatsInput, "5");
    await userEvent.click(screen.getByRole("button", { name: /Add Seats/i }));

    await waitFor(() => {
      expect(eventsApi.addSeatsApi).toHaveBeenCalledWith("e-1", 5);
    });

    await userEvent.click(screen.getByRole("button", { name: /Next/i }));
    await waitFor(() => {
      expect(eventsApi.fetchEventsPage).toHaveBeenCalledWith(
        {},
        { page: 2, limit: 8 },
      );
    });
    expect(await screen.findByText("Indie Night")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Delete/i }));
    const confirmDeleteBtn = await screen.findByRole("button", {
      name: /Confirm Delete/i,
    });
    await userEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(eventsApi.deleteEventApi).toHaveBeenCalledWith("e-2");
    });
  });

  it("displays duplicate eventCode error when addSeats fails with 409", async () => {
    vi.mocked(eventsApi.addSeatsApi).mockRejectedValue(
      new ApiError(409, "Event code already exists"),
    );

    renderWithProviders(
      <AdminLayout>
        <AdminEventsPage />
      </AdminLayout>,
    );
    await userEvent.click(screen.getByRole("tab", { name: /Events Details/i }));
    expect(await screen.findByText("Cloud Summit")).toBeInTheDocument();

    const addSeatsInput = screen.getByPlaceholderText("+Seats");
    await userEvent.type(addSeatsInput, "5");
    await userEvent.click(screen.getByRole("button", { name: /Add Seats/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Event code already exists/i,
    );
  });
});
