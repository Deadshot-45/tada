import { Prisma, type Booking, type BookingStatus, type Event } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';

interface SeatTierRow {
  name: string;
  seats: number;
  price: number;
}

interface LockedEventRow {
  id: string;
  dateTime: Date;
  ticketPrice: Prisma.Decimal;
  seatsAvailable: number;
  seatTiers: SeatTierRow[] | null;
}

interface LockedBookingRow {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  status: BookingStatus;
}

export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number,
  tierName?: string,
): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<LockedEventRow[]>`
      SELECT id, "dateTime", "ticketPrice", "seatsAvailable", "seatTiers"
      FROM "Event"
      WHERE id = ${eventId}
      FOR UPDATE
    `;

    const event = rows[0];
    if (!event) {
      throw new AppError(404, 'Event not found');
    }

    if (event.dateTime <= new Date()) {
      throw new AppError(400, 'Cannot book tickets for a past event');
    }

    if (event.seatsAvailable < tickets) {
      throw new AppError(400, 'Not enough seats available');
    }

    let unitPrice = new Prisma.Decimal(event.ticketPrice);
    if (tierName && Array.isArray(event.seatTiers) && event.seatTiers.length > 0) {
      const matched = event.seatTiers.find(
        (t) => t.name.toLowerCase() === tierName.trim().toLowerCase(),
      );
      if (!matched) {
        throw new AppError(400, 'Invalid seat tier selected');
      }
      if (tickets > matched.seats) {
        throw new AppError(400, 'Not enough seats in selected tier');
      }
      unitPrice = new Prisma.Decimal(matched.price);
    }

    await tx.event.update({
      where: { id: eventId },
      data: { seatsAvailable: { decrement: tickets } },
    });

    const totalPrice = unitPrice.mul(tickets);

    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice,
        status: 'CONFIRMED',
      },
    });
  });
}

export async function addEventSeats(eventId: string, seats: number): Promise<Event> {
  try {
    return await prisma.event.update({
      where: { id: eventId },
      data: {
        totalSeats: { increment: seats },
        seatsAvailable: { increment: seats },
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      throw new AppError(404, 'Event not found');
    }
    throw err;
  }
}

export async function getUserBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { createdAt: 'desc' },
  });
}

export async function cancelBooking(userId: string, bookingId: string): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<LockedBookingRow[]>`
      SELECT id, "userId", "eventId", tickets, status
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

    const event = await tx.event.findUniqueOrThrow({
      where: { id: booking.eventId },
    });

    if (event.dateTime <= new Date()) {
      throw new AppError(400, 'Cannot cancel booking for a past event');
    }

    await tx.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: { increment: booking.tickets } },
    });

    return tx.booking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' },
    });
  });
}
