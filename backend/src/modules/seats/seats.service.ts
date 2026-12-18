import { Prisma, type SeatStatus, type SeatingMode } from '@prisma/client';
import { toShowtimeDto, toTicketTierDto } from '../../dto/events.dto.js';
import {
  toSeatResponseDto,
  type EventSeatsResponseDto,
  type SeatResponseDto,
} from '../../dto/seats.dto.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import type { SeatTierInput } from '../events/events.schema.js';

const SEATS_PER_ROW = 10;
export const HOLD_TTL_MS = 5 * 60 * 1000;

interface LockedShowtimeForSeatAction {
  id: string;
  eventId: string;
  dateTime: Date;
  seatsAvailable: number;
}

interface LockedEventPrice {
  id: string;
  ticketPrice: Prisma.Decimal;
  seatingMode: SeatingMode;
}

export interface LockedSeatRow {
  id: string;
  eventId: string;
  showtimeId: string;
  tierId: string | null;
  price: Prisma.Decimal | null;
  status: SeatStatus;
  heldByUserId: string | null;
  holdExpiresAt: Date | null;
}

export async function lockAndValidateSeatsForUser(
  tx: Prisma.TransactionClient,
  params: {
    eventId: string;
    showtimeId: string;
    userId: string;
    uniqueSeatIds: string[];
    now: Date;
    pastEventMessage: string;
  },
): Promise<{
  event: LockedEventPrice;
  showtime: LockedShowtimeForSeatAction;
  lockedSeats: LockedSeatRow[];
}> {
  const showtimes = await tx.$queryRaw<LockedShowtimeForSeatAction[]>`
    SELECT id, "eventId", "dateTime", "seatsAvailable"
    FROM "Showtime"
    WHERE id = ${params.showtimeId}
    FOR UPDATE
  `;

  const showtime = showtimes[0];
  if (!showtime) {
    throw new AppError(404, 'Showtime not found');
  }
  if (showtime.eventId !== params.eventId) {
    throw new AppError(400, 'Showtime does not belong to this event');
  }
  if (showtime.dateTime <= params.now) {
    throw new AppError(400, params.pastEventMessage);
  }

  const event = await tx.event.findUnique({
    where: { id: params.eventId },
    select: { id: true, ticketPrice: true, seatingMode: true },
  });
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  if (event.seatingMode === 'TIER_ONLY') {
    throw new AppError(400, 'Seat selection is not available for tier-only events');
  }

  const lockedSeats = await tx.$queryRaw<LockedSeatRow[]>`
    SELECT id, "eventId", "showtimeId", "tierId", price, status, "heldByUserId", "holdExpiresAt"
    FROM "Seat"
    WHERE "eventId" = ${params.eventId}
      AND "showtimeId" = ${params.showtimeId}
      AND id = ANY(${params.uniqueSeatIds})
    ORDER BY id ASC
    FOR UPDATE
  `;

  if (lockedSeats.length !== params.uniqueSeatIds.length) {
    throw new AppError(400, 'One or more selected seats are invalid for this showtime');
  }

  for (const seat of lockedSeats) {
    if (seat.status === 'BOOKED') {
      throw new AppError(409, 'One or more selected seats are already booked');
    }
    if (isHoldActive(seat, params.now) && seat.heldByUserId !== params.userId) {
      throw new AppError(409, 'One or more selected seats are currently held by another user');
    }
  }

  return { event, showtime, lockedSeats };
}

function indexToRowLabel(rowIndex: number): string {
  let n = rowIndex;
  let label = '';
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

export interface SeatDefinition {
  rowLabel: string;
  seatNumber: number;
  price: Prisma.Decimal | null;
  status: 'AVAILABLE';
}

export function buildSeatDefinitions(
  count: number,
  startIndex = 0,
  seatTiers?: SeatTierInput[],
): SeatDefinition[] {
  const tierPrices: Array<number | null> = [];
  if (seatTiers && seatTiers.length > 0) {
    for (const tier of seatTiers) {
      for (let i = 0; i < tier.seats; i++) {
        tierPrices.push(tier.price);
      }
    }
  }

  const seats: SeatDefinition[] = [];
  for (let i = 0; i < count; i++) {
    const globalIndex = startIndex + i;
    const rowIndex = Math.floor(globalIndex / SEATS_PER_ROW);
    const seatNumber = (globalIndex % SEATS_PER_ROW) + 1;
    const tierPrice = tierPrices[globalIndex] ?? null;

    seats.push({
      rowLabel: indexToRowLabel(rowIndex),
      seatNumber,
      price: tierPrice !== null ? new Prisma.Decimal(tierPrice) : null,
      status: 'AVAILABLE',
    });
  }
  return seats;
}

export function isHoldActive(seat: { status: SeatStatus; holdExpiresAt: Date | null }, now: Date): boolean {
  return seat.status === 'HELD' && seat.holdExpiresAt !== null && seat.holdExpiresAt > now;
}

export async function listEventSeats(
  eventId: string,
  showtimeId: string,
): Promise<EventSeatsResponseDto> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, ticketPrice: true, totalSeats: true, seatTiers: true, seatingMode: true },
  });
  if (!event) {
    throw new AppError(404, 'Event not found');
  }

  const showtime = await prisma.showtime.findUnique({
    where: { id: showtimeId },
  });
  if (!showtime) {
    throw new AppError(404, 'Showtime not found');
  }
  if (showtime.eventId !== eventId) {
    throw new AppError(400, 'Showtime does not belong to this event');
  }

  const tiers = await prisma.ticketTier.findMany({
    where: { eventId, showtimeId },
    orderBy: { sortOrder: 'asc' },
  });

  if (event.seatingMode === 'TIER_ONLY') {
    return {
      showtime: toShowtimeDto(showtime),
      tiers: tiers.map(toTicketTierDto),
      seats: [],
    };
  }

  let seats = await prisma.seat.findMany({
    where: { eventId, showtimeId },
    orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    include: { tier: { select: { id: true, name: true, price: true } } },
  });

  if (seats.length === 0 && event.totalSeats > 0) {
    const rawTiers = Array.isArray(event.seatTiers)
      ? (event.seatTiers as unknown as SeatTierInput[])
      : undefined;
    const definitions = buildSeatDefinitions(event.totalSeats, 0, rawTiers);
    await prisma.seat.createMany({
      data: definitions.map((d) => ({ ...d, eventId, showtimeId })),
      skipDuplicates: true,
    });
    seats = await prisma.seat.findMany({
      where: { eventId, showtimeId },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
      include: { tier: { select: { id: true, name: true, price: true } } },
    });
  }

  const now = new Date();
  const normalizedSeats = seats.map((seat) => {
    const expiredHold = seat.status === 'HELD' && (!seat.holdExpiresAt || seat.holdExpiresAt <= now);
    return {
      ...seat,
      price: seat.price ?? event.ticketPrice,
      status: expiredHold ? 'AVAILABLE' : seat.status,
      heldByUserId: expiredHold ? null : seat.heldByUserId,
      holdExpiresAt: expiredHold ? null : seat.holdExpiresAt,
    };
  });

  return {
    showtime: toShowtimeDto(showtime),
    tiers: tiers.map(toTicketTierDto),
    seats: normalizedSeats.map(toSeatResponseDto),
  };
}

export async function holdSeats(
  userId: string,
  eventId: string,
  showtimeId: string,
  seatIds: string[],
): Promise<SeatResponseDto[]> {
  const uniqueSeatIds = [...new Set(seatIds)].sort();
  if (uniqueSeatIds.length === 0) {
    throw new AppError(400, 'At least one seat must be selected');
  }

  return prisma.$transaction(async (tx) => {
    const now = new Date();
    await lockAndValidateSeatsForUser(tx, {
      eventId,
      showtimeId,
      userId,
      uniqueSeatIds,
      now,
      pastEventMessage: 'Cannot hold seats for a past showtime',
    });

    const holdExpiresAt = new Date(now.getTime() + HOLD_TTL_MS);

    await tx.seat.updateMany({
      where: { id: { in: uniqueSeatIds } },
      data: {
        status: 'HELD',
        heldByUserId: userId,
        holdExpiresAt,
      },
    });

    const heldSeats = await tx.seat.findMany({
      where: { id: { in: uniqueSeatIds } },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    });
    return heldSeats.map(toSeatResponseDto);
  });
}
