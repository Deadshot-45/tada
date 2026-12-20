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
  dateTime: Date;
  endsAt: Date | null;
  label: string | null;
  seatsAvailable: number;
}

export interface TicketTierDto {
  id: string;
  name: string;
  price: unknown;
  capacity: number;
  seatsAvailable: number;
  sortOrder: number;
}

export interface EventDetailDto {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  venueAddress: string;
  googleMapsUrl: string | null;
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
  showtimeSlots: ShowtimeDto[];
}

export interface EventResponseDto extends EventDetailDto {
  startDate: Date | null;
  endDate: Date | null;
  ticketTiers: TicketTierDto[];
  confirmedBookings: number;
  spotlightTag: SpotlightTagDto | null;
}

export interface EventListItemDto {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  venueAddress: string;
  googleMapsUrl: string | null;
  category: string;
  seatingMode: SeatingMode;
  imageUrl: string | null;
  images?: EventImageDto[];
  dateTime: Date;
  startDate?: Date | null;
  endDate?: Date | null;
  releaseDate: Date | null;
  durationMinutes: number | null;
  ticketPrice: unknown;
  totalSeats: number;
  seatsAvailable: number;
  showtimeSlots?: ShowtimeDto[];
  spotlightTag: SpotlightTagDto | null;
}

export interface PaginatedEventsResponseDto {
  events: EventListItemDto[];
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
  endsAt?: Date | null;
  label: string | null;
  seatsAvailable: number;
}): ShowtimeDto {
  return {
    id: showtime.id,
    dateTime: showtime.dateTime,
    endsAt: showtime.endsAt ?? null,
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
    name: tier.name,
    price: tier.price,
    capacity: tier.capacity,
    seatsAvailable: tier.seatsAvailable,
    sortOrder: tier.sortOrder,
  };
}
