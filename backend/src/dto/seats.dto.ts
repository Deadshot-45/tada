import type { SeatStatus } from '@prisma/client';
import type { ShowtimeDto, TicketTierDto } from './events.dto.js';

// Request DTOs
export interface GetSeatsQueryDto {
  showtimeId: string;
}

export interface HoldSeatsRequestDto {
  showtimeId: string;
  seatIds: string[];
}

// Response DTOs
export interface SeatTierSummaryDto {
  id: string;
  name: string;
  price: unknown;
}

export interface SeatResponseDto {
  id: string;
  eventId: string;
  showtimeId: string;
  rowLabel: string;
  seatNumber: number;
  price: unknown;
  tierId: string | null;
  tier?: SeatTierSummaryDto | null;
  status: SeatStatus;
  heldByUserId: string | null;
  holdExpiresAt: Date | null;
}

export interface EventSeatsResponseDto {
  showtime: ShowtimeDto;
  tiers: TicketTierDto[];
  seats: SeatResponseDto[];
}

export interface HoldSeatsResponseDto {
  seats: SeatResponseDto[];
}

export function toSeatResponseDto(seat: {
  id: string;
  eventId: string;
  showtimeId: string;
  rowLabel: string;
  seatNumber: number;
  price: unknown;
  tierId: string | null;
  tier?: { id: string; name: string; price: unknown } | null;
  status: SeatStatus;
  heldByUserId: string | null;
  holdExpiresAt: Date | null;
}): SeatResponseDto {
  return {
    id: seat.id,
    eventId: seat.eventId,
    showtimeId: seat.showtimeId,
    rowLabel: seat.rowLabel,
    seatNumber: seat.seatNumber,
    price: seat.price,
    tierId: seat.tierId,
    ...(seat.tier !== undefined
      ? {
          tier: seat.tier
            ? { id: seat.tier.id, name: seat.tier.name, price: seat.tier.price }
            : null,
        }
      : {}),
    status: seat.status,
    heldByUserId: seat.heldByUserId,
    holdExpiresAt: seat.holdExpiresAt,
  };
}
