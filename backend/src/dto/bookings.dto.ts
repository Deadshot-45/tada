import type { BookingStatus } from '@prisma/client';
import type { PaginationMeta } from '../lib/pagination.js';
import type { AddSeatsInput, BookTicketsInput } from '../modules/bookings/bookings.schema.js';

// Request DTOs
export type BookTicketsRequestDto = BookTicketsInput;
export type AddSeatsRequestDto = AddSeatsInput;

// Response DTOs
export interface BookingEventSummaryDto {
  id: string;
  name: string;
  venue: string;
  venueAddress?: string;
  googleMapsUrl?: string | null;
  category: string;
  dateTime: Date;
  releaseDate: Date | null;
  durationMinutes: number | null;
  imageUrl: string | null;
}

export interface BookingShowtimeSummaryDto {
  id: string;
  dateTime: Date;
  endsAt: Date | null;
  label: string | null;
}

export interface BookingTierSummaryDto {
  id: string;
  name: string;
}

export interface BookingSeatSummaryDto {
  id: string;
  seat: {
    id: string;
    rowLabel: string;
    seatNumber: number;
  };
}

export interface BookingResponseDto {
  id: string;
  tickets: number;
  totalPrice: unknown;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  transactionId: string | null;
  paymentMode: string | null;
  paymentDetails: string | null;
  transactionAt: Date | null;
  event?: BookingEventSummaryDto;
  showtime?: BookingShowtimeSummaryDto;
  tier?: BookingTierSummaryDto | null;
  bookedSeats?: BookingSeatSummaryDto[];
}

export interface BookingListItemDto {
  id: string;
  tickets: number;
  totalPrice: unknown;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event?: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    venueAddress?: string;
    googleMapsUrl?: string | null;
    category: string;
    dateTime: Date;
  };
  showtime?: {
    id: string;
    dateTime: Date;
    endsAt: Date | null;
    label: string | null;
  };
  tier?: {
    id: string;
    name: string;
  } | null;
  bookedSeats?: Array<{
    id: string;
    seat: {
      id: string;
      rowLabel: string;
      seatNumber: number;
    };
  }>;
}

export interface PaginatedBookingsResponseDto {
  bookings: BookingListItemDto[];
  pagination: PaginationMeta;
}

export function toBookingListItemDto(booking: {
  id: string;
  tickets: number;
  totalPrice: unknown;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event?: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    venueAddress?: string;
    googleMapsUrl?: string | null;
    category: string;
    dateTime: Date;
  } | null;
  showtime?: {
    id: string;
    dateTime: Date;
    endsAt?: Date | null;
    label: string | null;
  } | null;
  tier?: {
    id: string;
    name: string;
  } | null;
  bookedSeats?: Array<{
    id: string;
    seat: {
      id: string;
      rowLabel: string;
      seatNumber: number;
    };
  }>;
}): BookingListItemDto {
  return {
    id: booking.id,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    ...(booking.event
      ? {
          event: {
            id: booking.event.id,
            eventCode: booking.event.eventCode,
            name: booking.event.name,
            venue: booking.event.venue,
            ...(booking.event.venueAddress !== undefined ? { venueAddress: booking.event.venueAddress } : {}),
            ...(booking.event.googleMapsUrl !== undefined ? { googleMapsUrl: booking.event.googleMapsUrl } : {}),
            category: booking.event.category,
            dateTime: booking.event.dateTime,
          },
        }
      : {}),
    ...(booking.showtime
      ? {
          showtime: {
            id: booking.showtime.id,
            dateTime: booking.showtime.dateTime,
            endsAt: booking.showtime.endsAt ?? null,
            label: booking.showtime.label,
          },
        }
      : {}),
    ...(booking.tier !== undefined
      ? { tier: booking.tier ? { id: booking.tier.id, name: booking.tier.name } : null }
      : {}),
    ...(booking.bookedSeats
      ? {
          bookedSeats: booking.bookedSeats.map((bs) => ({
            id: bs.id,
            seat: {
              id: bs.seat.id,
              rowLabel: bs.seat.rowLabel,
              seatNumber: bs.seat.seatNumber,
            },
          })),
        }
      : {}),
  };
}

export function toBookingResponseDto(booking: {
  id: string;
  tickets: number;
  totalPrice: unknown;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  transactionId: string | null;
  paymentMode: string | null;
  paymentDetails: string | null;
  transactionAt: Date | null;
  event?: {
    id: string;
    name: string;
    venue: string;
    venueAddress?: string;
    googleMapsUrl?: string | null;
    category: string;
    dateTime: Date;
    releaseDate: Date | null;
    durationMinutes: number | null;
    images?: Array<{ url: string; isCover: boolean }>;
  };
  showtime?: {
    id: string;
    dateTime: Date;
    endsAt?: Date | null;
    label: string | null;
  };
  tier?: {
    id: string;
    name: string;
  } | null;
  bookedSeats?: Array<{
    id: string;
    seat: {
      id: string;
      rowLabel: string;
      seatNumber: number;
    };
  }>;
}): BookingResponseDto {
  const coverImage =
    booking.event?.images?.find((img) => img.isCover)?.url ??
    booking.event?.images?.[0]?.url ??
    null;

  return {
    id: booking.id,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    transactionId: booking.transactionId,
    paymentMode: booking.paymentMode,
    paymentDetails: booking.paymentDetails,
    transactionAt: booking.transactionAt,
    ...(booking.event
      ? {
          event: {
            id: booking.event.id,
            name: booking.event.name,
            venue: booking.event.venue,
            ...(booking.event.venueAddress !== undefined ? { venueAddress: booking.event.venueAddress } : {}),
            ...(booking.event.googleMapsUrl !== undefined ? { googleMapsUrl: booking.event.googleMapsUrl } : {}),
            category: booking.event.category,
            dateTime: booking.event.dateTime,
            releaseDate: booking.event.releaseDate,
            durationMinutes: booking.event.durationMinutes,
            imageUrl: coverImage,
          },
        }
      : {}),
    ...(booking.showtime
      ? {
          showtime: {
            id: booking.showtime.id,
            dateTime: booking.showtime.dateTime,
            endsAt: booking.showtime.endsAt ?? null,
            label: booking.showtime.label,
          },
        }
      : {}),
    ...(booking.tier !== undefined
      ? { tier: booking.tier ? { id: booking.tier.id, name: booking.tier.name } : null }
      : {}),
    ...(booking.bookedSeats
      ? {
          bookedSeats: booking.bookedSeats.map((bs) => ({
            id: bs.id,
            seat: {
              id: bs.seat.id,
              rowLabel: bs.seat.rowLabel,
              seatNumber: bs.seat.seatNumber,
            },
          })),
        }
      : {}),
  };
}
