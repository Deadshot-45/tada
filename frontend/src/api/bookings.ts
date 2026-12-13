import { apiFetch } from './client';
import type {
  BookingItem,
  PaginatedBookingsResponse,
  PaginationMeta,
} from '../types/api';

export async function fetchMyBookings(): Promise<BookingItem[]> {
  const data = await apiFetch<{ bookings: BookingItem[] }>('/bookings/me');
  return data.bookings;
}

export async function fetchMyBookingsPage(
  options: { page?: number; limit?: number } = {},
): Promise<PaginatedBookingsResponse> {
  const page = options.page ?? 1;
  const limit = options.limit ?? 10;
  const data = await apiFetch<{ bookings: BookingItem[]; pagination?: PaginationMeta }>(
    `/bookings/me?page=${page}&limit=${limit}`,
  );
  return {
    bookings: data.bookings,
    pagination: data.pagination ?? {
      page,
      limit,
      total: data.bookings.length,
      totalPages: 1,
      hasMore: false,
    },
  };
}

export async function cancelBookingApi(bookingId: string): Promise<BookingItem> {
  const data = await apiFetch<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
  return data.booking;
}
