import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb, resetDb, testPrisma } from './helpers/db.js';
import { createUserAndToken } from './helpers/auth.js';

const app = createApp();

const offsetDate = (hoursOffset: number): Date =>
  new Date(Date.now() + hoursOffset * 60 * 60 * 1000);

describe('Slot-Scoped Seats & Holds API', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await disconnectDb();
  });

  describe('Event creation with showtimeSlots & add-seats', () => {
    it('creates Showtime and per-showtime Seat rows for single-slot and multi-slot events, and scopes add-seats to showtimeId', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin@example.com',
        role: 'ADMIN',
      });

      const slot1Date = offsetDate(24);
      const slot2Date = offsetDate(48);

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'MULTI-SLOT-1',
          name: 'Multi-Slot Movie',
          venue: 'Main Hall',
          category: 'MOVIE',
          dateTime: slot1Date.toISOString(),
          startDate: slot1Date.toISOString(),
          endDate: slot2Date.toISOString(),
          ticketPrice: 50,
          totalSeats: 6,
          showtimeSlots: [
            { dateTime: slot1Date.toISOString(), label: 'Day 1 · 6:00 PM' },
            { dateTime: slot2Date.toISOString(), label: 'Day 2 · 6:00 PM' },
          ],
        });

      expect(created.status).toBe(201);
      const eventId = created.body.event.id as string;
      expect(created.body.event.showtimeSlots).toHaveLength(2);

      const showtimes = await testPrisma.showtime.findMany({
        where: { eventId },
        orderBy: { dateTime: 'asc' },
      });
      expect(showtimes).toHaveLength(2);
      expect(showtimes[0].seatsAvailable).toBe(6);
      expect(showtimes[1].seatsAvailable).toBe(6);

      const slot1Seats = await testPrisma.seat.findMany({ where: { showtimeId: showtimes[0].id } });
      const slot2Seats = await testPrisma.seat.findMany({ where: { showtimeId: showtimes[1].id } });
      expect(slot1Seats).toHaveLength(6);
      expect(slot2Seats).toHaveLength(6);

      // Add seats only to showtimes[0]
      const added = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ showtimeId: showtimes[0].id, seats: 4 });

      expect(added.status).toBe(200);

      const updatedSlot1Seats = await testPrisma.seat.findMany({
        where: { showtimeId: showtimes[0].id },
      });
      const updatedSlot2Seats = await testPrisma.seat.findMany({
        where: { showtimeId: showtimes[1].id },
      });
      expect(updatedSlot1Seats).toHaveLength(10);
      expect(updatedSlot2Seats).toHaveLength(6);

      const refreshedSlot1 = await testPrisma.showtime.findUniqueOrThrow({
        where: { id: showtimes[0].id },
      });
      expect(refreshedSlot1.seatsAvailable).toBe(10);
    });
  });

  describe('GET /api/events/:id/seats?showtimeId=...', () => {
    it('returns only seats for the requested showtimeId, treats expired holds as AVAILABLE, and rejects missing/mismatched showtimeId', async () => {
      const { userId } = await createUserAndToken({ email: 'u1@example.com', role: 'USER' });

      const event = await testPrisma.event.create({
        data: {
          eventCode: 'SEAT-SLOT-LIST',
          name: 'Slot List Event',
          venue: 'Hall A',
          category: 'MOVIE',
          dateTime: offsetDate(24),
          ticketPrice: 40,
          totalSeats: 2,
          seatsAvailable: 4,
        },
      });

      const otherEvent = await testPrisma.event.create({
        data: {
          eventCode: 'OTHER-EVT',
          name: 'Other Event',
          venue: 'Hall Z',
          category: 'MOVIE',
          dateTime: offsetDate(24),
          ticketPrice: 40,
          totalSeats: 1,
          seatsAvailable: 1,
        },
      });

      const slotA = await testPrisma.showtime.create({
        data: { eventId: event.id, dateTime: offsetDate(24), label: 'Slot A', seatsAvailable: 2 },
      });
      const slotB = await testPrisma.showtime.create({
        data: { eventId: event.id, dateTime: offsetDate(48), label: 'Slot B', seatsAvailable: 2 },
      });
      const otherSlot = await testPrisma.showtime.create({
        data: { eventId: otherEvent.id, dateTime: offsetDate(24), label: 'Other', seatsAvailable: 1 },
      });

      await testPrisma.seat.createMany({
        data: [
          {
            eventId: event.id,
            showtimeId: slotA.id,
            rowLabel: 'A',
            seatNumber: 1,
            status: 'HELD',
            heldByUserId: userId,
            holdExpiresAt: new Date(Date.now() - 60_000),
          },
          {
            eventId: event.id,
            showtimeId: slotA.id,
            rowLabel: 'A',
            seatNumber: 2,
            status: 'BOOKED',
          },
          {
            eventId: event.id,
            showtimeId: slotB.id,
            rowLabel: 'A',
            seatNumber: 1,
            status: 'AVAILABLE',
          },
        ],
      });

      const missingRes = await request(app).get(`/api/events/${event.id}/seats`);
      expect(missingRes.status).toBe(400);

      const mismatchedRes = await request(app).get(
        `/api/events/${event.id}/seats?showtimeId=${otherSlot.id}`,
      );
      expect(mismatchedRes.status).toBe(400);

      const slotARes = await request(app).get(
        `/api/events/${event.id}/seats?showtimeId=${slotA.id}`,
      );
      expect(slotARes.status).toBe(200);
      expect(slotARes.body.showtime.id).toBe(slotA.id);
      expect(slotARes.body.showtime.dateTime).toBeTruthy();
      expect(slotARes.body.seats).toHaveLength(2);
      expect(slotARes.body.seats.every((s: { showtimeId: string }) => s.showtimeId === slotA.id)).toBe(
        true,
      );

      const expiredSeat = slotARes.body.seats.find((s: { seatNumber: number }) => s.seatNumber === 1);
      expect(expiredSeat.status).toBe('AVAILABLE');
      expect(expiredSeat.heldByUserId).toBeNull();
    });
  });

  describe('POST /api/events/:id/hold', () => {
    it('holds seats within the specified showtimeId, rejects cross-slot seatIds, and rejects past showtimes', async () => {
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
          eventCode: 'HOLD-SLOT-1',
          name: 'Slot Hold Event',
          venue: 'Hall B',
          category: 'MOVIE',
          dateTime: offsetDate(24),
          ticketPrice: 50,
          totalSeats: 1,
          seatsAvailable: 2,
        },
      });

      const pastSlot = await testPrisma.showtime.create({
        data: { eventId: event.id, dateTime: offsetDate(-2), label: 'Past', seatsAvailable: 1 },
      });
      const slotA = await testPrisma.showtime.create({
        data: { eventId: event.id, dateTime: offsetDate(24), label: 'Slot A', seatsAvailable: 1 },
      });
      const slotB = await testPrisma.showtime.create({
        data: { eventId: event.id, dateTime: offsetDate(48), label: 'Slot B', seatsAvailable: 1 },
      });

      const pastSeat = await testPrisma.seat.create({
        data: { eventId: event.id, showtimeId: pastSlot.id, rowLabel: 'A', seatNumber: 1 },
      });
      const seatA1 = await testPrisma.seat.create({
        data: { eventId: event.id, showtimeId: slotA.id, rowLabel: 'A', seatNumber: 1 },
      });
      const seatB1 = await testPrisma.seat.create({
        data: { eventId: event.id, showtimeId: slotB.id, rowLabel: 'A', seatNumber: 1 },
      });

      const pastRes = await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ showtimeId: pastSlot.id, seatIds: [pastSeat.id] });
      expect(pastRes.status).toBe(400);

      // Cross-slot seatId rejected
      const crossRes = await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ showtimeId: slotA.id, seatIds: [seatB1.id] });
      expect(crossRes.status).toBe(400);

      // Valid hold in slot A
      const holdA = await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ showtimeId: slotA.id, seatIds: [seatA1.id] });
      expect(holdA.status).toBe(200);
      expect(holdA.body.seats[0].heldByUserId).toBe(u1Id);

      // Same seat A-1 in slot B is still available for u2
      const holdB = await request(app)
        .post(`/api/events/${event.id}/hold`)
        .set('Authorization', `Bearer ${u2Token}`)
        .send({ showtimeId: slotB.id, seatIds: [seatB1.id] });
      expect(holdB.status).toBe(200);
    });
  });
});
