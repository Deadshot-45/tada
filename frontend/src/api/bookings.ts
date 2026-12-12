import { apiFetch } from './client';
import type { BookingItem } from '../types/api';

export async function fetchMyBookings(): Promise<BookingItem[]> {
  const data = await apiFetch<{ bookings: BookingItem[] }>('/bookings/me');
  return data.bookings;
}

export async function cancelBookingApi(bookingId: string): Promise<BookingItem> {
  const data = await apiFetch<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
  return data.booking;
}
