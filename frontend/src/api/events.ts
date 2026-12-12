import { apiFetch } from './client';
import type {
  BookingItem,
  EventItem,
  EventSearchFilters,
  EventShowtime,
  SeatItem,
  SeatTier,
} from '../types/api';

export interface EventImageInput {
  url: string;
  isCover?: boolean;
}

export interface CreateEventPayload {
  eventCode?: string;
  name: string;
  description?: string;
  venue: string;
  category: string;
  imageUrl?: string;
  images?: EventImageInput[];
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  seatTiers?: SeatTier[];
  showtimes?: EventShowtime[];
}

export type UpdateEventPayload = Partial<Omit<CreateEventPayload, 'totalSeats'>>;

export async function fetchEvents(filters: EventSearchFilters = {}): Promise<EventItem[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value && value.trim() !== '') {
      params.set(key, value.trim());
    }
  });

  const query = params.toString();
  const path = query ? `/events/search?${query}` : '/events';
  const data = await apiFetch<{ events: EventItem[] }>(path);
  return data.events;
}

export async function fetchEventById(id: string): Promise<EventItem> {
  const data = await apiFetch<{ event: EventItem }>(`/events/${id}`);
  return data.event;
}

export async function fetchEventSeats(eventId: string): Promise<SeatItem[]> {
  const data = await apiFetch<{ seats: SeatItem[] }>(`/events/${eventId}/seats`);
  return data.seats;
}

export async function holdSeatsApi(eventId: string, seatIds: string[]): Promise<SeatItem[]> {
  const data = await apiFetch<{ seats: SeatItem[] }>(`/events/${eventId}/hold`, {
    method: 'POST',
    body: JSON.stringify({ seatIds }),
  });
  return data.seats;
}

export async function bookTicketsApi(
  eventId: string,
  seatIds: string[],
): Promise<BookingItem> {
  const data = await apiFetch<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ seatIds }),
  });
  return data.booking;
}

export async function createEventApi(payload: CreateEventPayload): Promise<EventItem> {
  const data = await apiFetch<{ event: EventItem }>('/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.event;
}

export async function updateEventApi(
  id: string,
  payload: UpdateEventPayload,
): Promise<EventItem> {
  const data = await apiFetch<{ event: EventItem }>(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return data.event;
}

export async function deleteEventApi(id: string): Promise<void> {
  await apiFetch<{ message: string }>(`/events/${id}`, { method: 'DELETE' });
}

export async function addSeatsApi(id: string, seats: number): Promise<EventItem> {
  const data = await apiFetch<{ event: EventItem }>(`/events/${id}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats }),
  });
  return data.event;
}
