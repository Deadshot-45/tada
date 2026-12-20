import { apiFetch } from './client';
import type {
  BookingItem,
  EventItem,
  EventSearchFilters,
  PaginatedEventsResponse,
  PaginationMeta,
  SeatItem,
  ShowtimeRecord,
  TicketTierRecord,
} from '../types/api';

export interface EventSeatsResponse {
  showtime: ShowtimeRecord;
  tiers?: TicketTierRecord[];
  seats: SeatItem[];
}

export interface TierOnlyBookingInput {
  showtimeId: string;
  tierId: string;
  tickets: number;
  paymentMode?: string;
  paymentDetails?: string;
}

export interface BookingPaymentInput {
  paymentMode?: string;
  paymentDetails?: string;
}

export async function fetchEventsPage(
  filters: EventSearchFilters = {},
  options: { page?: number; limit?: number } = {},
): Promise<PaginatedEventsResponse> {
  const page = options.page ?? 1;
  const limit = options.limit ?? 15;
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (typeof value === 'string' && value.trim() !== '') {
      params.set(key, value.trim());
    }
  });

  const hasFilters = Array.from(params.keys()).length > 0;
  params.set('page', String(page));
  params.set('limit', String(limit));

  const basePath = hasFilters ? '/events/search' : '/events';
  const data = await apiFetch<{ events: EventItem[]; pagination?: PaginationMeta }>(
    `${basePath}?${params.toString()}`,
  );

  console.log(data)

  return {
    events: data.events,
    pagination: data.pagination ?? {
      page,
      limit,
      total: data.events.length,
      totalPages: 1,
      hasMore: false,
    },
  };
}

export async function fetchFeaturedEvents(limit = 5, venue?: string): Promise<EventItem[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (venue?.trim()) {
    params.set('venue', venue.trim());
  }
  const data = await apiFetch<{ events: EventItem[] }>(`/events/featured?${params.toString()}`);
  return data.events;
}

export async function fetchEventById(id: string): Promise<EventItem> {
  const data = await apiFetch<{ event: EventItem }>(`/events/${id}`);
  return data.event;
}

export async function fetchEventSeats(
  eventId: string,
  showtimeId: string,
): Promise<EventSeatsResponse> {
  return apiFetch<EventSeatsResponse>(
    `/events/${eventId}/seats?showtimeId=${encodeURIComponent(showtimeId)}`,
  );
}

export async function holdSeatsApi(
  eventId: string,
  showtimeId: string,
  seatIds: string[],
): Promise<SeatItem[]> {
  const data = await apiFetch<{ seats: SeatItem[] }>(`/events/${eventId}/hold`, {
    method: 'POST',
    body: JSON.stringify({ showtimeId, seatIds }),
  });
  return data.seats;
}

export async function bookSeatMapTicketsApi(
  eventId: string,
  showtimeId: string,
  seatIds: string[],
  payment?: BookingPaymentInput,
): Promise<BookingItem> {
  const data = await apiFetch<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ showtimeId, seatIds, ...payment }),
  });
  return data.booking;
}

export async function bookTierOnlyTicketsApi(
  eventId: string,
  input: TierOnlyBookingInput,
): Promise<BookingItem> {
  const data = await apiFetch<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.booking;
}
