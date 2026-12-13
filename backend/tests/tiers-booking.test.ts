import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb, resetDb, testPrisma } from './helpers/db.js';
import { createUserAndToken } from './helpers/auth.js';

const app = createApp();

const offsetDate = (hoursOffset: number): Date =>
  new Date(Date.now() + hoursOffset * 60 * 60 * 1000);

describe('TicketTiers & TIER_ONLY / SEAT_MAP Integration API', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await disconnectDb();
  });

  it('creates TIER_ONLY event with default Front/Middle/Back tiers and returns tiers on GET /seats', async () => {
    const { token: adminToken } = await createUserAndToken({
      email: 'admin@example.com',
      role: 'ADMIN',
    });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'TIER-DEF-1',
        name: 'Tier Only Concert',
        venue: 'Arena',
        category: 'CONCERT',
        seatingMode: 'TIER_ONLY',
        dateTime: offsetDate(48).toISOString(),
        ticketPrice: 40,
        totalSeats: 30,
      });

    expect(created.status).toBe(201);
    expect(created.body.event.seatingMode).toBe('TIER_ONLY');

    const eventId = created.body.event.id as string;
    const showtimeId = created.body.event.showtimeSlots[0].id as string;

    const seatsRes = await request(app).get(`/api/events/${eventId}/seats?showtimeId=${showtimeId}`);
    expect(seatsRes.status).toBe(200);
    expect(seatsRes.body.seats).toEqual([]);
    expect(seatsRes.body.tiers).toHaveLength(3);
    expect(seatsRes.body.tiers.map((t: { name: string }) => t.name)).toEqual([
      'Front',
      'Middle',
      'Back',
    ]);
  });

  it('books TIER_ONLY tickets atomically, prevents concurrent overbooking, and restores tier capacity on cancel', async () => {
    const { token: adminToken } = await createUserAndToken({
      email: 'admin@example.com',
      role: 'ADMIN',
    });
    const { token: u1Token } = await createUserAndToken({
      email: 'u1@example.com',
      role: 'USER',
    });
    const { token: u2Token } = await createUserAndToken({
      email: 'u2@example.com',
      role: 'USER',
    });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'TIER-BOOK-1',
        name: 'Rock Show',
        venue: 'Dome',
        category: 'CONCERT',
        seatingMode: 'TIER_ONLY',
        dateTime: offsetDate(48).toISOString(),
        ticketPrice: 50,
        totalSeats: 10,
        seatTiers: [
          { name: 'Front', seats: 3, price: 100 },
          { name: 'Back', seats: 7, price: 50 },
        ],
      });

    expect(created.status).toBe(201);
    const eventId = created.body.event.id as string;
    const showtimeId = created.body.event.showtimeSlots[0].id as string;

    const seatsRes = await request(app).get(`/api/events/${eventId}/seats?showtimeId=${showtimeId}`);
    const frontTier = seatsRes.body.tiers.find((t: { name: string }) => t.name === 'Front');
    expect(frontTier).toBeTruthy();

    // Invalid ticket counts rejected with 400
    for (const badTickets of [0, -1, 1.5, 4]) {
      const badRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ showtimeId, tierId: frontTier.id, tickets: badTickets });
      expect(badRes.status).toBe(400);
    }

    // Hold rejected on TIER_ONLY
    const holdRes = await request(app)
      .post(`/api/events/${eventId}/hold`)
      .set('Authorization', `Bearer ${u1Token}`)
      .send({ showtimeId, seatIds: ['any'] });
    expect(holdRes.status).toBe(400);

    // Concurrent race for 2 tickets each when Front only has 3
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${u1Token}`)
        .send({ showtimeId, tierId: frontTier.id, tickets: 2 }),
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${u2Token}`)
        .send({ showtimeId, tierId: frontTier.id, tickets: 2 }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 400]);

    const winnerRes = r1.status === 201 ? r1 : r2;
    const winnerToken = r1.status === 201 ? u1Token : u2Token;
    expect(Number(winnerRes.body.booking.totalPrice)).toBe(200);
    expect(winnerRes.body.booking.tierId).toBe(frontTier.id);

    const tierAfterBook = await testPrisma.ticketTier.findUniqueOrThrow({
      where: { id: frontTier.id },
    });
    expect(tierAfterBook.seatsAvailable).toBe(1);

    // Cancel restores tier, showtime, and event seatsAvailable
    const cancelRes = await request(app)
      .post(`/api/bookings/${winnerRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${winnerToken}`);
    expect(cancelRes.status).toBe(200);

    const tierAfterCancel = await testPrisma.ticketTier.findUniqueOrThrow({
      where: { id: frontTier.id },
    });
    expect(tierAfterCancel.seatsAvailable).toBe(3);

    // Admin add-seats with tierId
    const addRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ showtimeId, tierId: frontTier.id, seats: 2 });
    expect(addRes.status).toBe(200);

    const tierAfterAdd = await testPrisma.ticketTier.findUniqueOrThrow({
      where: { id: frontTier.id },
    });
    expect(tierAfterAdd.capacity).toBe(5);
    expect(tierAfterAdd.seatsAvailable).toBe(5);
  }, 30_000);
});
