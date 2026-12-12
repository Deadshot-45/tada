import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb, resetDb, testPrisma } from './helpers/db.js';
import { createUserAndToken } from './helpers/auth.js';

const app = createApp();

const offsetDate = (hoursOffset: number): Date =>
  new Date(Date.now() + hoursOffset * 60 * 60 * 1000);

async function createEventWithShowtimes(options: {
  eventCode: string;
  ticketPrice: number;
  seatsPerSlot: number;
  slotOffsetsHours?: number[];
}) {
  const offsets = options.slotOffsetsHours ?? [24];
  const event = await testPrisma.event.create({
    data: {
      eventCode: options.eventCode,
      name: `Event ${options.eventCode}`,
      venue: 'Main Arena',
      category: 'MOVIE',
      dateTime: offsetDate(offsets[0]),
      ticketPrice: options.ticketPrice,
      totalSeats: options.seatsPerSlot,
      seatsAvailable: options.seatsPerSlot * offsets.length,
    },
  });

  const slots = [];
  for (let idx = 0; idx < offsets.length; idx++) {
    const showtime = await testPrisma.showtime.create({
      data: {
        eventId: event.id,
        dateTime: offsetDate(offsets[idx]),
        label: `Slot ${idx + 1}`,
        seatsAvailable: options.seatsPerSlot,
      },
    });
    const seats = await Promise.all(
      Array.from({ length: options.seatsPerSlot }, (_, i) =>
        testPrisma.seat.create({
          data: {
            eventId: event.id,
            showtimeId: showtime.id,
            rowLabel: 'A',
            seatNumber: i + 1,
            status: 'AVAILABLE',
          },
        }),
      ),
    );
    slots.push({ showtime, seats });
  }

  return { event, slots };
}

describe('Slot-Scoped Bookings & Concurrency API', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await disconnectDb();
  });

  describe('POST /api/events/:id/book', () => {
    it('books selected seats for a showtimeId, creates BookedSeat rows, decrements Showtime & Event seatsAvailable, and snapshots totalPrice', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin@example.com',
        role: 'ADMIN',
      });
      const { token: userToken } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const { event, slots } = await createEventWithShowtimes({
        eventCode: 'BOOK-SLOT-1',
        ticketPrice: 50,
        seatsPerSlot: 5,
      });
      const { showtime, seats } = slots[0];
      const selectedIds = [seats[0].id, seats[1].id, seats[2].id];

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ showtimeId: showtime.id, seatIds: selectedIds });

      expect(res.status).toBe(201);
      expect(res.body.booking.status).toBe('CONFIRMED');
      expect(res.body.booking.showtimeId).toBe(showtime.id);
      expect(res.body.booking.tickets).toBe(3);
      expect(Number(res.body.booking.totalPrice)).toBe(150);
      expect(res.body.booking.bookedSeats).toHaveLength(3);

      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99 });

      const refreshedShowtime = await testPrisma.showtime.findUniqueOrThrow({
        where: { id: showtime.id },
      });
      expect(refreshedShowtime.seatsAvailable).toBe(2);

      const refreshedEvent = await testPrisma.event.findUniqueOrThrow({
        where: { id: event.id },
      });
      expect(refreshedEvent.seatsAvailable).toBe(2);

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookings.status).toBe(200);
      expect(Number(myBookings.body.bookings[0].totalPrice)).toBe(150);
      expect(myBookings.body.bookings[0].showtime.id).toBe(showtime.id);
    });

    it('allows booking the same seat position in Slot B even when booked in Slot A', async () => {
      const { token: u1Token } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });
      const { token: u2Token } = await createUserAndToken({ email: 'u2@example.com', role: 'USER' });

      const { event, slots } = await createEventWithShowtimes({
        eventCode: 'CROSS-SLOT-1',
        ticketPrice: 40,
        seatsPerSlot: 2,
        slotOffsetsHours: [24, 48],
      });

      const slotA = slots[0];
      const slotB = slots[1];

      const bookA = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ showtimeId: slotA.showtime.id, seatIds: [slotA.seats[0].id] });
      expect(bookA.status).toBe(201);

      const bookB = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${u2Token}`)
        .send({ showtimeId: slotB.showtime.id, seatIds: [slotB.seats[0].id] });
      expect(bookB.status).toBe(201);
    });

    it('rejects cross-slot seatIds, missing showtimeId, and past showtimes with 400', async () => {
      const { token } = await createUserAndToken({ email: 'user@example.com', role: 'USER' });

      const { event, slots } = await createEventWithShowtimes({
        eventCode: 'VAL-SLOT-1',
        ticketPrice: 25,
        seatsPerSlot: 2,
        slotOffsetsHours: [-2, 24, 48],
      });

      const [pastSlot, slotA, slotB] = slots;

      const missingShowtime = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seatIds: [slotA.seats[0].id] });
      expect(missingShowtime.status).toBe(400);

      const crossSlot = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ showtimeId: slotA.showtime.id, seatIds: [slotB.seats[0].id] });
      expect(crossSlot.status).toBe(400);

      const pastRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ showtimeId: pastSlot.showtime.id, seatIds: [pastSlot.seats[0].id] });
      expect(pastRes.status).toBe(400);
    });

    it('prevents double-booking the same seat in the same showtimeId under concurrent requests', async () => {
      const { token: u1 } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });
      const { token: u2 } = await createUserAndToken({ email: 'u2@example.com', role: 'USER' });

      const { event, slots } = await createEventWithShowtimes({
        eventCode: 'RACE-SLOT-1',
        ticketPrice: 100,
        seatsPerSlot: 1,
      });
      const { showtime, seats } = slots[0];

      const [r1, r2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${u1}`)
          .send({ showtimeId: showtime.id, seatIds: [seats[0].id] }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${u2}`)
          .send({ showtimeId: showtime.id, seatIds: [seats[0].id] }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const finalSlot = await testPrisma.showtime.findUniqueOrThrow({ where: { id: showtime.id } });
      expect(finalSlot.seatsAvailable).toBe(0);

      const bookedSeatCount = await testPrisma.bookedSeat.count({
        where: { showtimeId: showtime.id, seatId: seats[0].id },
      });
      expect(bookedSeatCount).toBe(1);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels a booking, restores Showtime & Event seatsAvailable, and blocks double-cancel or wrong owner', async () => {
      const { token: ownerToken } = await createUserAndToken({
        email: 'owner@example.com',
        role: 'USER',
      });
      const { token: otherToken } = await createUserAndToken({
        email: 'other@example.com',
        role: 'USER',
      });

      const { event, slots } = await createEventWithShowtimes({
        eventCode: 'CANC-SLOT-1',
        ticketPrice: 40,
        seatsPerSlot: 4,
        slotOffsetsHours: [48],
      });
      const { showtime, seats } = slots[0];
      const targetSeatIds = [seats[0].id, seats[1].id];

      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ showtimeId: showtime.id, seatIds: targetSeatIds });
      const bookingId = booked.body.booking?.id as string;

      const wrongOwner = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherToken}`);
      expect(wrongOwner.status).toBe(403);

      const cancelled = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(cancelled.status).toBe(200);
      expect(cancelled.body.booking.status).toBe('CANCELLED');

      const afterCancelSlot = await testPrisma.showtime.findUniqueOrThrow({
        where: { id: showtime.id },
      });
      expect(afterCancelSlot.seatsAvailable).toBe(4);

      const doubleCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(doubleCancel.status).toBe(400);
    });

    it('rejects cancelling a booking for a past showtime with 400', async () => {
      const { userId, token } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const { event: pastEvent, slots } = await createEventWithShowtimes({
        eventCode: 'PAST-SLOT-CANC',
        ticketPrice: 25,
        seatsPerSlot: 2,
        slotOffsetsHours: [-1],
      });
      const { showtime, seats } = slots[0];

      const booking = await testPrisma.booking.create({
        data: {
          userId,
          eventId: pastEvent.id,
          showtimeId: showtime.id,
          tickets: 1,
          totalPrice: 25,
          status: 'CONFIRMED',
          bookedSeats: {
            create: [{ eventId: pastEvent.id, showtimeId: showtime.id, seatId: seats[0].id }],
          },
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
    });
  });
});
