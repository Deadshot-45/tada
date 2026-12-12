import { Prisma, type Seat, type SeatStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import type { SeatTierInput } from '../events/events.schema.js';

const SEATS_PER_ROW = 10;
export const HOLD_TTL_MS = 5 * 60 * 1000;

interface LockedEventForSeatAction {
  id: string;
  dateTime: Date;
  ticketPrice: Prisma.Decimal;
}

export interface LockedSeatRow {
  id: string;
  eventId: string;
  price: Prisma.Decimal | null;
  status: SeatStatus;
  heldByUserId: string | null;
  holdExpiresAt: Date | null;
}

export async function lockAndValidateSeatsForUser(
  tx: Prisma.TransactionClient,
  params: {
    eventId: string;
    userId: string;
    uniqueSeatIds: string[];
    now: Date;
    pastEventMessage: string;
  },
): Promise<{ event: LockedEventForSeatAction; lockedSeats: LockedSeatRow[] }> {
  const events = await tx.$queryRaw<LockedEventForSeatAction[]>`
    SELECT id, "dateTime", "ticketPrice"
    FROM "Event"
    WHERE id = ${params.eventId}
    FOR UPDATE
  `;

  const event = events[0];
  if (!event) {
    throw new AppError(404, 'Event not found');
  }

  if (event.dateTime <= params.now) {
    throw new AppError(400, params.pastEventMessage);
  }

  const lockedSeats = await tx.$queryRaw<LockedSeatRow[]>`
    SELECT id, "eventId", price, status, "heldByUserId", "holdExpiresAt"
    FROM "Seat"
    WHERE "eventId" = ${params.eventId}
      AND id = ANY(${params.uniqueSeatIds})
    ORDER BY id ASC
    FOR UPDATE
  `;

  if (lockedSeats.length !== params.uniqueSeatIds.length) {
    throw new AppError(400, 'One or more selected seats are invalid for this event');
  }

  for (const seat of lockedSeats) {
    if (seat.status === 'BOOKED') {
      throw new AppError(409, 'One or more selected seats are already booked');
    }
    if (isHoldActive(seat, params.now) && seat.heldByUserId !== params.userId) {
      throw new AppError(409, 'One or more selected seats are currently held by another user');
    }
  }

  return { event, lockedSeats };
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

export function buildSeatDefinitions(
  count: number,
  startIndex = 0,
  seatTiers?: SeatTierInput[],
): Prisma.SeatCreateManyEventInput[] {
  const tierPrices: Array<number | null> = [];
  if (seatTiers && seatTiers.length > 0) {
    for (const tier of seatTiers) {
      for (let i = 0; i < tier.seats; i++) {
        tierPrices.push(tier.price);
      }
    }
  }

  const seats: Prisma.SeatCreateManyEventInput[] = [];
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

export async function listEventSeats(eventId: string): Promise<Seat[]> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, ticketPrice: true, totalSeats: true, seatTiers: true },
  });
  if (!event) {
    throw new AppError(404, 'Event not found');
  }

  let seats = await prisma.seat.findMany({
    where: { eventId },
    orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
  });

  if (seats.length === 0 && event.totalSeats > 0) {
    const tiers = Array.isArray(event.seatTiers)
      ? (event.seatTiers as unknown as SeatTierInput[])
      : undefined;
    const definitions = buildSeatDefinitions(event.totalSeats, 0, tiers);
    await prisma.seat.createMany({
      data: definitions.map((d) => ({ ...d, eventId })),
      skipDuplicates: true,
    });
    seats = await prisma.seat.findMany({
      where: { eventId },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    });
  }

  const now = new Date();
  return seats.map((seat) => {
    const expiredHold = seat.status === 'HELD' && (!seat.holdExpiresAt || seat.holdExpiresAt <= now);
    return {
      ...seat,
      price: seat.price ?? event.ticketPrice,
      status: expiredHold ? 'AVAILABLE' : seat.status,
      heldByUserId: expiredHold ? null : seat.heldByUserId,
      holdExpiresAt: expiredHold ? null : seat.holdExpiresAt,
    };
  });
}

export async function holdSeats(userId: string, eventId: string, seatIds: string[]): Promise<Seat[]> {
  const uniqueSeatIds = [...new Set(seatIds)].sort();
  if (uniqueSeatIds.length === 0) {
    throw new AppError(400, 'At least one seat must be selected');
  }

  return prisma.$transaction(async (tx) => {
    const now = new Date();
    await lockAndValidateSeatsForUser(tx, {
      eventId,
      userId,
      uniqueSeatIds,
      now,
      pastEventMessage: 'Cannot hold seats for a past event',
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

    return tx.seat.findMany({
      where: { id: { in: uniqueSeatIds } },
      orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
    });
  });
}
