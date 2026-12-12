import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb, resetDb, testPrisma } from './helpers/db.js';
import { createUserAndToken } from './helpers/auth.js';

const app = createApp();

const offsetDate = (hoursOffset: number): Date =>
  new Date(Date.now() + hoursOffset * 60 * 60 * 1000);

describe('Bookings & Concurrency API', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await disconnectDb();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and snapshots totalPrice', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin@example.com',
        role: 'ADMIN',
      });
      const { token: userToken } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'BOOK-1',
          name: 'Concert',
          venue: 'Arena',
          category: 'MUSIC',
          dateTime: offsetDate(24),
          ticketPrice: 50,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking.tickets).toBe(3);
      expect(Number(res.body.booking.totalPrice)).toBe(150);
      expect(res.body.booking.status).toBe('CONFIRMED');

      // Update event price later — booking totalPrice must remain 150
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99 });

      const refreshedEvent = await testPrisma.event.findUniqueOrThrow({
        where: { id: event.id },
      });
      expect(refreshedEvent.seatsAvailable).toBe(7);

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookings.status).toBe(200);
      expect(Number(myBookings.body.bookings[0].totalPrice)).toBe(150);
    });

    it('rejects 0, negative, float, string, or over-capacity ticket counts with 400 without modifying seats', async () => {
      const { token } = await createUserAndToken({ email: 'user@example.com', role: 'USER' });
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'VAL-1',
          name: 'Workshop',
          venue: 'Room A',
          category: 'TECH',
          dateTime: offsetDate(24),
          ticketPrice: 25,
          totalSeats: 5,
          seatsAvailable: 5,
        },
      });

      for (const badValue of [0, -2, 1.5, 'two', 6]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: badValue });
        expect(res.status).toBe(400);
      }

      const untouched = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(untouched.seatsAvailable).toBe(5);
    });

    it('rejects booking a past event with 400', async () => {
      const { token } = await createUserAndToken({ email: 'user@example.com', role: 'USER' });
      const pastEvent = await testPrisma.event.create({
        data: {
          eventCode: 'PAST-1',
          name: 'Past Show',
          venue: 'Old Hall',
          category: 'MUSIC',
          dateTime: offsetDate(-2),
          ticketPrice: 20,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
    });

    it('prevents overbooking under concurrent requests for the last seat', async () => {
      const { token: u1 } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });
      const { token: u2 } = await createUserAndToken({ email: 'u2@example.com', role: 'USER' });

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'RACE-1',
          name: 'Last Ticket Show',
          venue: 'Small Club',
          category: 'MUSIC',
          dateTime: offsetDate(24),
          ticketPrice: 100,
          totalSeats: 1,
          seatsAvailable: 1,
        },
      });

      const [r1, r2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${u1}`)
          .send({ tickets: 1 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${u2}`)
          .send({ tickets: 1 }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 400]);

      const finalEvent = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(finalEvent.seatsAvailable).toBe(0);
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

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'SEAT-1',
          name: 'Expandable Event',
          venue: 'Hall',
          category: 'TECH',
          dateTime: offsetDate(24),
          ticketPrice: 30,
          totalSeats: 10,
          seatsAvailable: 10,
        },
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
    it('cancels a booking, restores seats, and blocks double-cancel or wrong owner', async () => {
      const { token: ownerToken } = await createUserAndToken({
        email: 'owner@example.com',
        role: 'USER',
      });
      const { token: otherToken } = await createUserAndToken({
        email: 'other@example.com',
        role: 'USER',
      });

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'CANC-1',
          name: 'Cancellable Event',
          venue: 'Theater',
          category: 'ART',
          dateTime: offsetDate(48),
          ticketPrice: 40,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });

      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ tickets: 4 });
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

      const afterCancel = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(afterCancel.seatsAvailable).toBe(10);

      const doubleCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(doubleCancel.status).toBe(400);

      const afterDouble = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(afterDouble.seatsAvailable).toBe(10);
    });

    it('rejects cancelling a booking for a past event with 400', async () => {
      const { userId, token } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const pastEvent = await testPrisma.event.create({
        data: {
          eventCode: 'PAST-CANC',
          name: 'Already Happened',
          venue: 'Hall',
          category: 'ART',
          dateTime: offsetDate(-1),
          ticketPrice: 25,
          totalSeats: 10,
          seatsAvailable: 8,
        },
      });

      const booking = await testPrisma.booking.create({
        data: {
          userId,
          eventId: pastEvent.id,
          tickets: 2,
          totalPrice: 50,
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
    });
  });
});
