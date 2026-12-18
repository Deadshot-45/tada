import type { SeatingMode } from '@prisma/client';
import type { PaginationMeta } from '../lib/pagination.js';
import type {
  CreateEventInput,
  SearchEventsInput,
  SeatTierInput,
  UpdateEventInput,
} from '../modules/events/events.schema.js';

// Request DTOs
export type CreateEventRequestDto = CreateEventInput;
export type UpdateEventRequestDto = UpdateEventInput;
export type SearchEventsRequestDto = SearchEventsInput;

// Response DTOs
export type SpotlightTagDto = 'TRENDING' | 'POPULAR' | 'SELLING_FAST' | 'FEATURED';

export interface EventImageDto {
  id: string;
  url: string;
  isCover: boolean;
}

export interface ShowtimeDto {
  id: string;
  eventId: string;
  dateTime: Date;
  label: string | null;
  seatsAvailable: number;
}

export interface TicketTierDto {
  id: string;
  eventId: string;
  showtimeId: string | null;
  name: string;
  price: unknown;
  capacity: number;
  seatsAvailable: number;
  sortOrder: number;
}

export interface EventResponseDto {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  seatingMode: SeatingMode;
  imageUrl: string | null;
  images: EventImageDto[];
  dateTime: Date;
  startDate: Date | null;
  endDate: Date | null;
  releaseDate: Date | null;
  durationMinutes: number | null;
  ticketPrice: unknown;
  totalSeats: number;
  seatsAvailable: number;
  seatTiers: SeatTierInput[] | unknown | null;
  ticketTiers: TicketTierDto[];
  showtimeSlots: ShowtimeDto[];
  confirmedBookings: number;
  spotlightTag: SpotlightTagDto | null;
}

export interface PaginatedEventsResponseDto {
  events: EventResponseDto[];
  pagination: PaginationMeta;
}

export function toEventImageDto(image: {
  id: string;
  url: string;
  isCover: boolean;
}): EventImageDto {
  return {
    id: image.id,
    url: image.url,
    isCover: image.isCover,
  };
}

export function toShowtimeDto(showtime: {
  id: string;
  eventId: string;
  dateTime: Date;
  label: string | null;
  seatsAvailable: number;
}): ShowtimeDto {
  return {
    id: showtime.id,
    eventId: showtime.eventId,
    dateTime: showtime.dateTime,
    label: showtime.label,
    seatsAvailable: showtime.seatsAvailable,
  };
}

export function toTicketTierDto(tier: {
  id: string;
  eventId: string;
  showtimeId: string | null;
  name: string;
  price: unknown;
  capacity: number;
  seatsAvailable: number;
  sortOrder: number;
}): TicketTierDto {
  return {
    id: tier.id,
    eventId: tier.eventId,
    showtimeId: tier.showtimeId,
    name: tier.name,
    price: tier.price,
    capacity: tier.capacity,
    seatsAvailable: tier.seatsAvailable,
    sortOrder: tier.sortOrder,
  };
}
