import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb, resetDb, testPrisma } from './helpers/db.js';
import { createUserAndToken } from './helpers/auth.js';

const app = createApp();

const offsetDate = (hoursOffset: number): Date =>
  new Date(Date.now() + hoursOffset * 60 * 60 * 1000);

describe('Seats & Holds API', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await disconnectDb();
  });

  describe('Seat generation & add-seats', () => {
    it('creates Seat rows when an event is created and when add-seats is called', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin@example.com',
        role: 'ADMIN',
      });

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'SEAT-GEN-1',
          name: 'Seat Gen Event',
          venue: 'Main Hall',
          category: 'TECH',
          dateTime: offsetDate(24).toISOString(),
          ticketPrice: 50,
          totalSeats: 12,
        });

      expect(created.status).toBe(201);
      const eventId = created.body.event.id as string;

      const initialSeats = await testPrisma.seat.findMany({
        where: { eventId },
        orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
      });
      expect(initialSeats).toHaveLength(12);
      expect(initialSeats.every((s) => s.status === 'AVAILABLE')).toBe(true);

      const added = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 });

      expect(added.status).toBe(200);
      expect(added.body.event.totalSeats).toBe(17);
      expect(added.body.event.seatsAvailable).toBe(17);

      const updatedSeats = await testPrisma.seat.findMany({ where: { eventId } });
      expect(updatedSeats).toHaveLength(17);
    });
  });

  describe('GET /api/events/:id/seats', () => {
    it('returns seats and treats expired holds as AVAILABLE', async () => {
      const { userId } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'SEAT-LIST-1',
          name: 'Seat List Event',
          venue: 'Hall A',
          category: 'MUSIC',
          dateTime: offsetDate(24),
          ticketPrice: 40,
          totalSeats: 3,
          seatsAvailable: 3,
        },
      });

      await testPrisma.seat.createMany({
        data: [
          { eventId: event.id, rowLabel: 'A', seatNumber: 1, status: 'AVAILABLE' },
          {
            eventId: event.id,
            rowLabel: 'A',
            seatNumber: 2,
            status: 'HELD',
            heldByUserId: userId,
            holdExpiresAt: new Date(Date.now() - 60_000),
          },
          {
            eventId: event.id,
            rowLabel: 'A',
            seatNumber: 3,
            status: 'HELD',
            heldByUserId: userId,
            holdExpiresAt: new Date(Date.now() + 300_000),
          },
        ],
      });

      const res = await request(app).get(`/api/events/${event.id}/seats`);
      expect(res.status).toBe(200);
      expect(res.body.seats).toHaveLength(3);

      const s1 = res.body.seats.find((s: { seatNumber: number }) => s.seatNumber === 1);
      const s2 = res.body.seats.find((s: { seatNumber: number }) => s.seatNumber === 2);
      const s3 = res.body.seats.find((s: { seatNumber: number }) => s.seatNumber === 3);

      expect(s1.status).toBe('AVAILABLE');
      expect(s2.status).toBe('AVAILABLE');
      expect(s2.heldByUserId).toBeNull();
      expect(s3.status).toBe('HELD');
      expect(s3.heldByUserId).toBe(userId);
    });
  });

  describe('POST /api/events/:id/hold', () => {
    it('places a temporary hold on available seats and blocks another user while active', async () => {
      const { userId: u1Id, token: u1Token } = await createUserAndToken({
        email: 'u1@example.com',
        role: 'USER',
      });
      const { token: u2Token } = await createUserAndToken({
        email: 'u2@example.com',
        role: 'USER',
      });

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'HOLD-1',
          name: 'Holdable Event',
          venue: 'Hall B',
          category: 'MUSIC',
          dateTime: offsetDate(24),
          ticketPrice: 50,
          totalSeats: 2,
          seatsAvailable: 2,
        },
      });

      const seatA1 = await testPrisma.seat.create({
        data: { eventId: event.id, rowLabel: 'A', seatNumber: 1, status: 'AVAILABLE' },
      });

      const holdRes = await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ seatIds: [seatA1.id] });

      expect(holdRes.status).toBe(200);
      expect(holdRes.body.seats).toHaveLength(1);
      expect(holdRes.body.seats[0].status).toBe('HELD');
      expect(holdRes.body.seats[0].heldByUserId).toBe(u1Id);
      expect(new Date(holdRes.body.seats[0].holdExpiresAt).getTime()).toBeGreaterThan(Date.now());

      const blockedRes = await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u2Token}`)
        .send({ seatIds: [seatA1.id] });

      expect(blockedRes.status).toBe(409);
    });

    it('allows another user to hold a seat after its previous hold has expired', async () => {
      const { userId: u1Id } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });
      const { userId: u2Id, token: u2Token } = await createUserAndToken({
        email: 'u2@example.com',
        role: 'USER',
      });

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'HOLD-EXP-1',
          name: 'Expired Hold Event',
          venue: 'Hall B',
          category: 'MUSIC',
          dateTime: offsetDate(24),
          ticketPrice: 50,
          totalSeats: 1,
          seatsAvailable: 1,
        },
      });

      const seat = await testPrisma.seat.create({
        data: {
          eventId: event.id,
          rowLabel: 'A',
          seatNumber: 1,
          status: 'HELD',
          heldByUserId: u1Id,
          holdExpiresAt: new Date(Date.now() - 10_000),
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u2Token}`)
        .send({ seatIds: [seat.id] });

      expect(res.status).toBe(200);
      expect(res.body.seats[0].heldByUserId).toBe(u2Id);
    });

    it('rejects holding seats for a past event or with empty/invalid seatIds with 400', async () => {
      const { token } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });

      const pastEvent = await testPrisma.event.create({
        data: {
          eventCode: 'HOLD-PAST',
          name: 'Past Event',
          venue: 'Hall C',
          category: 'TECH',
          dateTime: offsetDate(-2),
          ticketPrice: 30,
          totalSeats: 1,
          seatsAvailable: 1,
        },
      });

      const pastSeat = await testPrisma.seat.create({
        data: { eventId: pastEvent.id, rowLabel: 'A', seatNumber: 1, status: 'AVAILABLE' },
      });

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent.id}/hold`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seatIds: [pastSeat.id] });
      expect(pastRes.status).toBe(400);

      const futureEvent = await testPrisma.event.create({
        data: {
          eventCode: 'HOLD-BAD-SEATS',
          name: 'Future Event',
          venue: 'Hall D',
          category: 'TECH',
          dateTime: offsetDate(10),
          ticketPrice: 30,
          totalSeats: 1,
          seatsAvailable: 1,
        },
      });

      const emptyRes = await request(app)
        .post(`/api/events/${futureEvent.id}/hold`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seatIds: [] });
      expect(emptyRes.status).toBe(400);

      const invalidRes = await request(app)
        .post(`/api/events/${futureEvent.id}/hold`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seatIds: ['nonexistent-seat-id'] });
      expect(invalidRes.status).toBe(400);
    });
  });
});
