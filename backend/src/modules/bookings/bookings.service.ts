import { Prisma, type Booking, type BookingStatus, type Event } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { buildSeatDefinitions, lockAndValidateSeatsForUser } from '../seats/seats.service.js';

interface LockedBookingRow {
  id: string;
  userId: string;
  eventId: string;
  showtimeId: string;
  tickets: number;
  status: BookingStatus;
}

export async function bookTickets(
  userId: string,
  eventId: string,
  showtimeId: string,
  seatIds: string[],
) {
  const uniqueSeatIds = [...new Set(seatIds)].sort();
  if (uniqueSeatIds.length === 0 || uniqueSeatIds.length !== seatIds.length) {
    throw new AppError(400, 'Please select valid, non-duplicate seats');
  }

  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const { event, lockedSeats } = await lockAndValidateSeatsForUser(tx, {
      eventId,
      showtimeId,
      userId,
      uniqueSeatIds,
      now,
      pastEventMessage: 'Cannot book tickets for a past showtime',
    });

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

    await tx.showtime.update({
      where: { id: showtimeId },
      data: { seatsAvailable: { decrement: uniqueSeatIds.length } },
    });

    await tx.event.update({
      where: { id: eventId },
      data: { seatsAvailable: { decrement: uniqueSeatIds.length } },
    });

    return tx.booking.create({
      data: {
        userId,
        eventId,
        showtimeId,
        tickets: uniqueSeatIds.length,
        totalPrice,
        status: 'CONFIRMED',
        bookedAt: now,
        bookedSeats: {
          create: uniqueSeatIds.map((seatId) => ({ eventId, showtimeId, seatId })),
        },
      },
      include: {
        bookedSeats: {
          include: { seat: true },
        },
        event: true,
        showtime: true,
      },
    });
  });
}

export async function addEventSeats(
  eventId: string,
  showtimeId: string,
  seats: number,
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

    const existingCount = await tx.seat.count({ where: { showtimeId } });
    const newSeats = buildSeatDefinitions(seats, existingCount);

    await tx.seat.createMany({
      data: newSeats.map((s) => ({ ...s, eventId, showtimeId })),
    });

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
      },
    });
  });
}

export async function getUserBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    include: {
      event: true,
      showtime: true,
      bookedSeats: {
        include: { seat: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function cancelBooking(userId: string, bookingId: string): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<LockedBookingRow[]>`
      SELECT id, "userId", "eventId", "showtimeId", tickets, status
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
      select: { seatId: true },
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

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
      include: {
        bookedSeats: {
          include: { seat: true },
        },
        event: true,
      },
    });
  });
}
