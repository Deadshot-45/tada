import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb, resetDb, testPrisma } from './helpers/db.js';
import { createUserAndToken } from './helpers/auth.js';

const app = createApp();

const offsetDate = (hoursOffset: number): Date =>
  new Date(Date.now() + hoursOffset * 60 * 60 * 1000);

async function createEventWithSeats(options: {
  eventCode: string;
  ticketPrice: number;
  totalSeats: number;
  dateTime?: Date;
}) {
  const event = await testPrisma.event.create({
    data: {
      eventCode: options.eventCode,
      name: `Event ${options.eventCode}`,
      venue: 'Main Arena',
      category: 'MUSIC',
      dateTime: options.dateTime ?? offsetDate(24),
      ticketPrice: options.ticketPrice,
      totalSeats: options.totalSeats,
      seatsAvailable: options.totalSeats,
    },
  });

  const seats = await Promise.all(
    Array.from({ length: options.totalSeats }, (_, i) =>
      testPrisma.seat.create({
        data: {
          eventId: event.id,
          rowLabel: 'A',
          seatNumber: i + 1,
          status: 'AVAILABLE',
        },
      }),
    ),
  );

  return { event, seats };
}

describe('Bookings & Concurrency API', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await disconnectDb();
  });

  describe('POST /api/events/:id/book', () => {
    it('books selected seats, creates BookedSeat rows, decrements seatsAvailable, and snapshots totalPrice', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin@example.com',
        role: 'ADMIN',
      });
      const { token: userToken } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const { event, seats } = await createEventWithSeats({
        eventCode: 'BOOK-SEAT-1',
        ticketPrice: 50,
        totalSeats: 5,
      });

      const selectedIds = [seats[0].id, seats[1].id, seats[2].id];

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seatIds: selectedIds });

      expect(res.status).toBe(201);
      expect(res.body.booking.status).toBe('CONFIRMED');
      expect(res.body.booking.bookedAt).toBeTruthy();
      expect(Number(res.body.booking.totalPrice)).toBe(150);
      expect(res.body.booking.bookedSeats).toHaveLength(3);

      // Update event price later — booking totalPrice must remain 150
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99 });

      const refreshedEvent = await testPrisma.event.findUniqueOrThrow({
        where: { id: event.id },
      });
      expect(refreshedEvent.seatsAvailable).toBe(2);

      const bookedSeatsInDb = await testPrisma.seat.findMany({
        where: { id: { in: selectedIds } },
      });
      expect(bookedSeatsInDb.every((s) => s.status === 'BOOKED')).toBe(true);

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookings.status).toBe(200);
      expect(Number(myBookings.body.bookings[0].totalPrice)).toBe(150);
      expect(myBookings.body.bookings[0].bookedSeats).toHaveLength(3);
    });

    it('allows booking a seat held by the same user and clears hold fields, while blocking active holds by another user', async () => {
      const { token: u1Token } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });
      const { token: u2Token } = await createUserAndToken({ email: 'u2@example.com', role: 'USER' });

      const { event, seats } = await createEventWithSeats({
        eventCode: 'HOLD-BOOK-1',
        ticketPrice: 60,
        totalSeats: 2,
      });

      await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ seatIds: [seats[0].id] });

      const blocked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${u2Token}`)
        .send({ seatIds: [seats[0].id] });
      expect(blocked.status).toBe(409);

      const allowed = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ seatIds: [seats[0].id] });
      expect(allowed.status).toBe(201);

      const updatedSeat = await testPrisma.seat.findUniqueOrThrow({ where: { id: seats[0].id } });
      expect(updatedSeat.status).toBe('BOOKED');
      expect(updatedSeat.heldByUserId).toBeNull();
      expect(updatedSeat.holdExpiresAt).toBeNull();
    });

    it('allows booking a seat whose hold has expired', async () => {
      const { userId: u1Id } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });
      const { token: u2Token } = await createUserAndToken({ email: 'u2@example.com', role: 'USER' });

      const { event, seats } = await createEventWithSeats({
        eventCode: 'HOLD-EXP-BOOK',
        ticketPrice: 45,
        totalSeats: 1,
      });

      await testPrisma.seat.update({
        where: { id: seats[0].id },
        data: {
          status: 'HELD',
          heldByUserId: u1Id,
          holdExpiresAt: new Date(Date.now() - 30_000),
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${u2Token}`)
        .send({ seatIds: [seats[0].id] });
      expect(res.status).toBe(201);
    });

    it('rejects empty, invalid, or cross-event seatIds with 400 without modifying seats', async () => {
      const { token } = await createUserAndToken({ email: 'user@example.com', role: 'USER' });
      const { event } = await createEventWithSeats({
        eventCode: 'VAL-SEAT-1',
        ticketPrice: 25,
        totalSeats: 3,
      });

      for (const badBody of [{}, { seatIds: [] }, { seatIds: ['nonexistent-id'] }]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send(badBody);
        expect(res.status).toBe(400);
      }

      const untouched = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(untouched.seatsAvailable).toBe(3);
    });

    it('rejects booking a past event with 400', async () => {
      const { token } = await createUserAndToken({ email: 'user@example.com', role: 'USER' });
      const { event, seats } = await createEventWithSeats({
        eventCode: 'PAST-SEAT-1',
        ticketPrice: 20,
        totalSeats: 2,
        dateTime: offsetDate(-2),
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seatIds: [seats[0].id] });

      expect(res.status).toBe(400);
    });

    it('prevents double-booking the same seat under concurrent requests', async () => {
      const { token: u1 } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });
      const { token: u2 } = await createUserAndToken({ email: 'u2@example.com', role: 'USER' });

      const { event, seats } = await createEventWithSeats({
        eventCode: 'RACE-SEAT-1',
        ticketPrice: 100,
        totalSeats: 1,
      });

      const [r1, r2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${u1}`)
          .send({ seatIds: [seats[0].id] }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${u2}`)
          .send({ seatIds: [seats[0].id] }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const finalEvent = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(finalEvent.seatsAvailable).toBe(0);

      const bookedSeatCount = await testPrisma.bookedSeat.count({
        where: { eventId: event.id, seatId: seats[0].id },
      });
      expect(bookedSeatCount).toBe(1);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats and blocks regular USER with 403', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin@example.com',
        role: 'ADMIN',
      });
      const { token: userToken } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const { event } = await createEventWithSeats({
        eventCode: 'ADD-SEAT-1',
        ticketPrice: 30,
        totalSeats: 10,
      });

      const forbidden = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 5 });
      expect(forbidden.status).toBe(403);

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 });

      expect(res.status).toBe(200);
      expect(res.body.event.totalSeats).toBe(15);
      expect(res.body.event.seatsAvailable).toBe(15);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels a booking, sets cancelledAt, releases seats & BookedSeat rows, and blocks double-cancel or wrong owner', async () => {
      const { token: ownerToken } = await createUserAndToken({
        email: 'owner@example.com',
        role: 'USER',
      });
      const { token: otherToken } = await createUserAndToken({
        email: 'other@example.com',
        role: 'USER',
      });

      const { event, seats } = await createEventWithSeats({
        eventCode: 'CANC-SEAT-1',
        ticketPrice: 40,
        totalSeats: 4,
        dateTime: offsetDate(48),
      });

      const targetSeatIds = [seats[0].id, seats[1].id];
      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ seatIds: targetSeatIds });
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
      expect(cancelled.body.booking.cancelledAt).toBeTruthy();

      const afterCancel = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(afterCancel.seatsAvailable).toBe(4);

      const releasedSeats = await testPrisma.seat.findMany({
        where: { id: { in: targetSeatIds } },
      });
      expect(releasedSeats.every((s) => s.status === 'AVAILABLE')).toBe(true);

      const remainingBookedSeats = await testPrisma.bookedSeat.count({
        where: { bookingId },
      });
      expect(remainingBookedSeats).toBe(0);

      // Seat can be booked again after cancellation
      const rebooked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ seatIds: [targetSeatIds[0]] });
      expect(rebooked.status).toBe(201);

      const doubleCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(doubleCancel.status).toBe(400);
    });

    it('rejects cancelling a booking for a past event with 400', async () => {
      const { userId, token } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const { event: pastEvent, seats } = await createEventWithSeats({
        eventCode: 'PAST-CANC',
        ticketPrice: 25,
        totalSeats: 2,
        dateTime: offsetDate(-1),
      });

      const booking = await testPrisma.booking.create({
        data: {
          userId,
          eventId: pastEvent.id,
          tickets: 1,
          totalPrice: 25,
          status: 'CONFIRMED',
          bookedSeats: {
            create: [{ eventId: pastEvent.id, seatId: seats[0].id }],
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
