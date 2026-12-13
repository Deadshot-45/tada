import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb, resetDb } from './helpers/db.js';
import { createUserAndToken } from './helpers/auth.js';

const app = createApp();

const futureDate = (daysAhead: number): string => {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString();
};

describe('Events API', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await disconnectDb();
  });

  describe('Admin Event CRUD', () => {
    it('allows ADMIN to create an event and sets seatsAvailable = totalSeats', async () => {
      const { token } = await createUserAndToken({ email: 'admin@example.com', role: 'ADMIN' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'CONF-2027',
          name: 'TypeScript Conf',
          venue: 'Grand Hall',
          category: 'TECH',
          imageUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
          dateTime: futureDate(10),
          ticketPrice: 49.99,
          totalSeats: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'CONF-2027',
        name: 'TypeScript Conf',
        imageUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
        totalSeats: 100,
        seatsAvailable: 100,
      });
    });

    it('returns 403 when a regular USER tries to create, update, or delete an event', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin@example.com',
        role: 'ADMIN',
      });
      const { token: userToken } = await createUserAndToken({
        email: 'user@example.com',
        role: 'USER',
      });

      const forbiddenCreate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'USR-1',
          name: 'Blocked',
          venue: 'Hall',
          category: 'TECH',
          dateTime: futureDate(5),
          ticketPrice: 20,
          totalSeats: 10,
        });
      expect(forbiddenCreate.status).toBe(403);

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'ADM-1',
          name: 'Admin Event',
          venue: 'Hall',
          category: 'TECH',
          dateTime: futureDate(5),
          ticketPrice: 20,
          totalSeats: 10,
        });

      const eventId = created.body.event?.id as string;

      const forbiddenUpdate = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(forbiddenUpdate.status).toBe(403);

      const forbiddenDelete = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenDelete.status).toBe(403);
    });

    it('returns 409 Conflict on duplicate eventCode for POST and PUT', async () => {
      const { token } = await createUserAndToken({ email: 'admin@example.com', role: 'ADMIN' });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'DUP-1',
          name: 'First',
          venue: 'Venue A',
          category: 'MUSIC',
          dateTime: futureDate(5),
          ticketPrice: 30,
          totalSeats: 50,
        });

      const dupPost = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'DUP-1',
          name: 'Second',
          venue: 'Venue B',
          category: 'MUSIC',
          dateTime: futureDate(6),
          ticketPrice: 40,
          totalSeats: 50,
        });
      expect(dupPost.status).toBe(409);

      const second = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'DUP-2',
          name: 'Second',
          venue: 'Venue B',
          category: 'MUSIC',
          dateTime: futureDate(6),
          ticketPrice: 40,
          totalSeats: 50,
        });

      const dupPut = await request(app)
        .put(`/api/events/${second.body.event?.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ eventCode: 'DUP-1' });
      expect(dupPut.status).toBe(409);
    });
  });

  describe('GET /api/events/search & GET /api/events/:id', () => {
    it('filters by name, venue (case-insensitive partial), category (exact), date range, and price range', async () => {
      const { token } = await createUserAndToken({ email: 'admin@example.com', role: 'ADMIN' });

      const d1 = futureDate(5);
      const d2 = futureDate(15);

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'JAZZ-1',
          name: 'Midnight Jazz Night',
          venue: 'Blue Note Club',
          category: 'MUSIC',
          dateTime: d1,
          ticketPrice: 25,
          totalSeats: 40,
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'TECH-1',
          name: 'Cloud Summit',
          venue: 'Convention Center',
          category: 'TECH',
          dateTime: d2,
          ticketPrice: 120,
          totalSeats: 200,
        });

      const byName = await request(app).get('/api/events/search?name=jazz');
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('JAZZ-1');

      const byVenue = await request(app).get('/api/events/search?venue=blue%20note');
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);

      const byCategoryAndPrice = await request(app).get(
        '/api/events/search?category=TECH&minPrice=100&maxPrice=150',
      );
      expect(byCategoryAndPrice.status).toBe(200);
      expect(byCategoryAndPrice.body.events).toHaveLength(1);
      expect(byCategoryAndPrice.body.events[0].eventCode).toBe('TECH-1');

      const byDateBounds = await request(app).get(
        `/api/events/search?startDate=${encodeURIComponent(d1)}&endDate=${encodeURIComponent(d1)}`,
      );
      expect(byDateBounds.status).toBe(200);
      expect(byDateBounds.body.events).toHaveLength(1);
      expect(byDateBounds.body.events[0].eventCode).toBe('JAZZ-1');
    });

    it('does not confuse /api/events/search with /api/events/:id', async () => {
      const res = await request(app).get('/api/events/search');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.events)).toBe(true);
    });

    it('returns popular/trending upcoming events on GET /api/events/featured with spotlightTag', async () => {
      const { token: adminToken } = await createUserAndToken({
        email: 'admin-featured@example.com',
        role: 'ADMIN',
      });
      const { token: userToken } = await createUserAndToken({
        email: 'user-featured@example.com',
        role: 'USER',
      });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'QUIET-1',
          name: 'Quiet Meetup',
          venue: 'Room A',
          category: 'TECH',
          dateTime: futureDate(3),
          ticketPrice: 20,
          totalSeats: 20,
        });

      const popRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'HOT-1',
          name: 'Sold Out Arena Tour',
          venue: 'Grand Arena',
          category: 'CONCERT',
          seatingMode: 'TIER_ONLY',
          dateTime: futureDate(6),
          ticketPrice: 80,
          totalSeats: 10,
        });

      const hotEvent = popRes.body.event;
      const showtimeId = hotEvent.showtimeSlots[0].id;
      const tierId = hotEvent.ticketTiers[0].id;

      await request(app)
        .post(`/api/events/${hotEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ showtimeId, tierId, tickets: 2 });

      const featuredRes = await request(app).get('/api/events/featured?limit=5');
      expect(featuredRes.status).toBe(200);
      expect(featuredRes.body.events).toHaveLength(1);
      expect(featuredRes.body.events[0].eventCode).toBe('HOT-1');
      expect(featuredRes.body.events[0].spotlightTag).toBe('POPULAR');
    });
  });
});
