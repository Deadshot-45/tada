import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "./renderWithProviders";
import { AdminEventsPage } from "../pages/admin/AdminEventsPage";
import { AdminLayout } from "../components/admin/AdminLayout";
import * as eventsApi from "../api/events";
import { ApiError } from "../api/client";
import type { EventItem } from "../types/api";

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
  });

  it("renders the three admin sections: Dashboard, Event Creation, and Events Details", async () => {
    renderWithProviders(
      <AdminLayout>
        <AdminEventsPage />
      </AdminLayout>,
    );

    expect(screen.getByRole("tab", { name: /Dashboard/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("tab", { name: /Event Creation/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /Events Details/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Events by Category")).toBeInTheDocument();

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
