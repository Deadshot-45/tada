import crypto from 'node:crypto';
import { Prisma, type BookingStatus, type Event, type SeatingMode } from '@prisma/client';
import {
  toBookingListItemDto,
  toBookingResponseDto,
  type BookingListItemDto,
  type BookingResponseDto,
  type PaginatedBookingsResponseDto,
} from '../../dto/bookings.dto.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import {
  buildPaginationMeta,
  resolvePaginationParams,
  type PaginationQueryInput,
} from '../../lib/pagination.js';
import { buildSeatDefinitions, lockAndValidateSeatsForUser } from '../seats/seats.service.js';
import type { BookTicketsInput } from './bookings.schema.js';

interface LockedBookingRow {
  id: string;
  userId: string;
  eventId: string;
  showtimeId: string;
  tierId: string | null;
  tickets: number;
  status: BookingStatus;
}

interface LockedShowtimeRow {
  id: string;
  eventId: string;
  dateTime: Date;
  seatsAvailable: number;
}

interface LockedTierRow {
  id: string;
  eventId: string;
  showtimeId: string | null;
  price: Prisma.Decimal;
  seatsAvailable: number;
}

export function generateTransactionId(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TXN-${ts}-${rand}`;
}

export function buildBookingTransactionData(
  input: Pick<BookTicketsInput, 'paymentMode' | 'paymentDetails'>,
  now: Date,
): {
  transactionId: string;
  paymentMode: string;
  paymentDetails: string | null;
  transactionAt: Date;
  paymentStatus: 'SUCCESS';
} {
  return {
    transactionId: generateTransactionId(),
    paymentMode: input.paymentMode?.trim() || 'CARD',
    paymentDetails: input.paymentDetails?.trim() || null,
    transactionAt: now,
    paymentStatus: 'SUCCESS',
  };
}

export async function bookTickets(
  userId: string,
  eventId: string,
  input: BookTicketsInput,
) {
  if ('seatIds' in input) {
    const { showtimeId, seatIds } = input;
    const uniqueSeatIds = [...new Set(seatIds)].sort();
    if (uniqueSeatIds.length === 0 || uniqueSeatIds.length !== seatIds.length) {
      throw new AppError(400, 'Please select valid, non-duplicate seats');
    }

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const { event, showtime, lockedSeats } = await lockAndValidateSeatsForUser(tx, {
        eventId,
        showtimeId,
        userId,
        uniqueSeatIds,
        now,
        pastEventMessage: 'Cannot book tickets for a past showtime',
      });

      if (showtime.seatsAvailable < uniqueSeatIds.length) {
        throw new AppError(409, 'Not enough seats available for this showtime');
      }

      const totalPrice = lockedSeats.reduce(
        (sum, seat) => sum.add(new Prisma.Decimal(seat.price ?? event.ticketPrice)),
        new Prisma.Decimal(0),
      );

      await tx.seat.updateMany({
        where: { id: { in: uniqueSeatIds } },
        data: {
          status: 'BOOKED',
          heldByUserId: null,
          holdExpiresAt: null,
        },
      });

      const tierCounts = new Map<string, number>();
      for (const seat of lockedSeats) {
        if (seat.tierId) {
          tierCounts.set(seat.tierId, (tierCounts.get(seat.tierId) ?? 0) + 1);
        }
      }
      for (const [tierId, count] of tierCounts.entries()) {
        await tx.ticketTier.update({
          where: { id: tierId },
          data: { seatsAvailable: { decrement: count } },
        });
      }

      await tx.showtime.update({
        where: { id: showtimeId },
        data: { seatsAvailable: { decrement: uniqueSeatIds.length } },
      });

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: uniqueSeatIds.length } },
      });

      const created = await tx.booking.create({
        data: {
          userId,
          eventId,
          showtimeId,
          tickets: uniqueSeatIds.length,
          totalPrice,
          status: 'CONFIRMED',
          bookedAt: now,
          ...buildBookingTransactionData(input, now),
          bookedSeats: {
            create: uniqueSeatIds.map((seatId) => ({ eventId, showtimeId, seatId })),
          },
        },
        include: bookingListInclude,
      });
      return toBookingResponseDto(created);
    });
  }

  const { showtimeId, tierId, tickets } = input;
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const showtimes = await tx.$queryRaw<LockedShowtimeRow[]>`
      SELECT id, "eventId", "dateTime", "seatsAvailable"
      FROM "Showtime"
      WHERE id = ${showtimeId}
      FOR UPDATE
    `;
    const showtime = showtimes[0];
    if (!showtime) {
      throw new AppError(404, 'Showtime not found');
    }
    if (showtime.eventId !== eventId) {
      throw new AppError(400, 'Showtime does not belong to this event');
    }
    if (showtime.dateTime <= now) {
      throw new AppError(400, 'Cannot book tickets for a past showtime');
    }

    const event = await tx.event.findUnique({
      where: { id: eventId },
      select: { id: true, seatingMode: true, seatsAvailable: true },
    });
    if (!event) {
      throw new AppError(404, 'Event not found');
    }
    if (event.seatingMode !== 'TIER_ONLY') {
      throw new AppError(400, 'Please select specific seats for seat-map events');
    }

    const tiers = await tx.$queryRaw<LockedTierRow[]>`
      SELECT id, "eventId", "showtimeId", price, "seatsAvailable"
      FROM "TicketTier"
      WHERE id = ${tierId}
      FOR UPDATE
    `;
    const tier = tiers[0];
    if (!tier || tier.eventId !== eventId || (tier.showtimeId && tier.showtimeId !== showtimeId)) {
      throw new AppError(400, 'Invalid ticket tier for this showtime');
    }
    if (tier.seatsAvailable < tickets || showtime.seatsAvailable < tickets || event.seatsAvailable < tickets) {
      throw new AppError(400, 'Not enough seats available in selected tier');
    }

    await tx.ticketTier.update({
      where: { id: tier.id },
      data: { seatsAvailable: { decrement: tickets } },
    });
    await tx.showtime.update({
      where: { id: showtimeId },
      data: { seatsAvailable: { decrement: tickets } },
    });
    await tx.event.update({
      where: { id: eventId },
      data: { seatsAvailable: { decrement: tickets } },
    });

    const totalPrice = new Prisma.Decimal(tier.price).mul(tickets);
    const created = await tx.booking.create({
      data: {
        userId,
        eventId,
        showtimeId,
        tierId: tier.id,
        tickets,
        totalPrice,
        status: 'CONFIRMED',
        bookedAt: now,
        ...buildBookingTransactionData(input, now),
      },
      include: bookingListInclude,
    });
    return toBookingResponseDto(created);
  });
}

export async function addEventSeats(
  eventId: string,
  showtimeId: string,
  seats: number,
  tierId?: string,
): Promise<Event> {
  return prisma.$transaction(async (tx) => {
    const showtimes = await tx.$queryRaw<Array<{ id: string; eventId: string }>>`
      SELECT id, "eventId"
      FROM "Showtime"
      WHERE id = ${showtimeId}
      FOR UPDATE
    `;
    const showtime = showtimes[0];
    if (!showtime) {
      throw new AppError(404, 'Showtime not found');
    }
    if (showtime.eventId !== eventId) {
      throw new AppError(400, 'Showtime does not belong to this event');
    }

    const event = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { id: true, seatingMode: true },
    });

    let tierPrice: Prisma.Decimal | null = null;
    if (tierId) {
      const tier = await tx.ticketTier.findUnique({ where: { id: tierId } });
      if (!tier || tier.eventId !== eventId || (tier.showtimeId && tier.showtimeId !== showtimeId)) {
        throw new AppError(400, 'Invalid tier for this showtime');
      }
      tierPrice = tier.price;
      await tx.ticketTier.update({
        where: { id: tierId },
        data: {
          capacity: { increment: seats },
          seatsAvailable: { increment: seats },
        },
      });
    }

    if (event.seatingMode === ('SEAT_MAP' as SeatingMode)) {
      const existingCount = await tx.seat.count({ where: { showtimeId } });
      const newSeats = buildSeatDefinitions(seats, existingCount);

      await tx.seat.createMany({
        data: newSeats.map((s) => ({
          ...s,
          price: tierPrice ?? s.price,
          tierId: tierId ?? null,
          eventId,
          showtimeId,
        })),
      });
    }

    await tx.showtime.update({
      where: { id: showtimeId },
      data: { seatsAvailable: { increment: seats } },
    });

    return tx.event.update({
      where: { id: eventId },
      data: {
        seatsAvailable: { increment: seats },
      },
      include: {
        showtimeSlots: {
          orderBy: { dateTime: 'asc' },
        },
        ticketTiers: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
  });
}

const bookingListInclude = {
  event: {
    include: {
      images: {
        orderBy: [{ isCover: 'desc' as const }, { createdAt: 'asc' as const }],
      },
    },
  },
  showtime: true,
  tier: true,
  bookedSeats: {
    include: { seat: true },
  },
};

export async function getUserBookings(userId: string): Promise<BookingListItemDto[]> {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: bookingListInclude,
    orderBy: { createdAt: 'desc' },
  });
  return bookings.map(toBookingListItemDto);
}

export async function getUserBookingsPaginated(
  userId: string,
  query: PaginationQueryInput,
): Promise<PaginatedBookingsResponseDto> {
  const { page, limit, skip } = resolvePaginationParams(query, 10);
  const [total, bookings] = await Promise.all([
    prisma.booking.count({ where: { userId } }),
    prisma.booking.findMany({
      where: { userId },
      include: bookingListInclude,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);
  return {
    bookings: bookings.map(toBookingListItemDto),
    pagination: buildPaginationMeta(total, page, limit),
  };
}

export async function getBookingById(
  userId: string,
  bookingId: string,
): Promise<BookingResponseDto | null> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId, userId },
    include: bookingListInclude,
  });
  return booking ? toBookingResponseDto(booking) : null;
}

export async function cancelBooking(
  userId: string,
  bookingId: string,
): Promise<BookingResponseDto> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<LockedBookingRow[]>`
      SELECT id, "userId", "eventId", "showtimeId", "tierId", tickets, status
      FROM "Booking"
      WHERE id = ${bookingId}
      FOR UPDATE
    `;

    const booking = rows[0];
    if (!booking) {
      throw new AppError(404, 'Booking not found');
    }

    if (booking.userId !== userId) {
      throw new AppError(403, 'You do not have permission to cancel this booking');
    }

    if (booking.status === 'CANCELLED') {
      throw new AppError(400, 'Booking is already cancelled');
    }

    const showtime = await tx.showtime.findUniqueOrThrow({
      where: { id: booking.showtimeId },
    });

    if (showtime.dateTime <= new Date()) {
      throw new AppError(400, 'Cannot cancel booking for a past showtime');
    }

    const bookedSeats = await tx.bookedSeat.findMany({
      where: { bookingId },
      include: { seat: { select: { id: true, tierId: true } } },
    });

    if (bookedSeats.length > 0) {
      const seatIdsToRelease = bookedSeats.map((bs) => bs.seatId);
      await tx.seat.updateMany({
        where: { id: { in: seatIdsToRelease } },
        data: {
          status: 'AVAILABLE',
          heldByUserId: null,
          holdExpiresAt: null,
        },
      });
      await tx.bookedSeat.deleteMany({
        where: { bookingId },
      });

      const tierCounts = new Map<string, number>();
      for (const bs of bookedSeats) {
        if (bs.seat.tierId) {
          tierCounts.set(bs.seat.tierId, (tierCounts.get(bs.seat.tierId) ?? 0) + 1);
        }
      }
      for (const [tierId, count] of tierCounts.entries()) {
        await tx.ticketTier.update({
          where: { id: tierId },
          data: { seatsAvailable: { increment: count } },
        });
      }
    } else if (booking.tierId) {
      await tx.ticketTier.update({
        where: { id: booking.tierId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });
    }

    const seatsToRestore = bookedSeats.length > 0 ? bookedSeats.length : booking.tickets;
    await tx.showtime.update({
      where: { id: booking.showtimeId },
      data: { seatsAvailable: { increment: seatsToRestore } },
    });

    await tx.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: { increment: seatsToRestore } },
    });

    const updated = await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
      include: bookingListInclude,
    });
    return toBookingResponseDto(updated);
  });
}
