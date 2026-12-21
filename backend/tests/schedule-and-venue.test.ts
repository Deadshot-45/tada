import { describe, expect, it } from 'vitest';
import {
  createEventSchema,
  isValidGoogleMapsUrl,
  MAX_SHOWTIME_SLOTS,
  updateEventSchema,
} from '../src/modules/events/events.schema.js';
import { resolveShowtimeInputs } from '../src/modules/events/events.service.js';
import { toShowtimeDto } from '../src/dto/events.dto.js';

const baseEvent = {
  name: 'Design Summit',
  venue: 'Civic Hall',
  venueAddress: '100 Main St, Austin, TX 78701',
  category: 'CONFERENCE',
  dateTime: '2027-06-10T09:00:00.000Z',
  ticketPrice: 50,
  totalSeats: 100,
};

describe('Venue URL and multi-day schedule validation', () => {
  it('validates Google Maps URLs strictly', () => {
    expect(isValidGoogleMapsUrl('')).toBe(true);
    expect(isValidGoogleMapsUrl('https://maps.app.goo.gl/abc123')).toBe(true);
    expect(isValidGoogleMapsUrl('https://maps.google.com/?q=12.97,77.59')).toBe(true);
    expect(isValidGoogleMapsUrl('https://www.google.com/maps/place/Austin')).toBe(true);
    expect(isValidGoogleMapsUrl('https://goo.gl/maps/xyz')).toBe(true);

    expect(isValidGoogleMapsUrl('javascript:alert(1)')).toBe(false);
    expect(isValidGoogleMapsUrl('https://evil.example.com/maps')).toBe(false);
    expect(isValidGoogleMapsUrl('https://www.google.com/search?q=maps')).toBe(false);
    expect(isValidGoogleMapsUrl('not-a-url')).toBe(false);
  });

  it('requires venueAddress on create and rejects invalid googleMapsUrl', () => {
    const missingAddress = createEventSchema.safeParse({
      ...baseEvent,
      venueAddress: '',
    });
    expect(missingAddress.success).toBe(false);

    const badMapsUrl = createEventSchema.safeParse({
      ...baseEvent,
      googleMapsUrl: 'https://example.com/not-maps',
    });
    expect(badMapsUrl.success).toBe(false);

    const valid = createEventSchema.safeParse({
      ...baseEvent,
      googleMapsUrl: 'https://maps.app.goo.gl/test123',
      startDate: '2027-06-10T00:00:00.000Z',
      endDate: '2027-06-11T00:00:00.000Z',
      showtimeSlots: [
        {
          dateTime: '2027-06-10T09:00:00.000Z',
          endsAt: '2027-06-10T11:30:00.000Z',
          label: 'Keynote',
        },
        {
          dateTime: '2027-06-11T09:00:00.000Z',
          endsAt: '2027-06-11T11:30:00.000Z',
          label: 'Day 2',
        },
      ],
    });
    expect(valid.success).toBe(true);
  });

  it('rejects endDate before startDate and endsAt not after dateTime', () => {
    const badRange = createEventSchema.safeParse({
      ...baseEvent,
      startDate: '2027-06-12T00:00:00.000Z',
      endDate: '2027-06-10T00:00:00.000Z',
    });
    expect(badRange.success).toBe(false);

    const badEndTime = updateEventSchema.safeParse({
      showtimeSlots: [
        {
          dateTime: '2027-06-10T14:00:00.000Z',
          endsAt: '2027-06-10T13:00:00.000Z',
        },
      ],
    });
    expect(badEndTime.success).toBe(false);
  });

  it('rejects duplicate sessions, out-of-range sessions, and excessive slot counts', () => {
    const duplicate = createEventSchema.safeParse({
      ...baseEvent,
      showtimeSlots: [
        { dateTime: '2027-06-10T09:00:00.000Z' },
        { dateTime: '2027-06-10T09:00:00.000Z' },
      ],
    });
    expect(duplicate.success).toBe(false);

    const outOfRange = createEventSchema.safeParse({
      ...baseEvent,
      startDate: '2027-06-10T00:00:00.000Z',
      endDate: '2027-06-11T00:00:00.000Z',
      showtimeSlots: [{ dateTime: '2027-06-13T09:00:00.000Z' }],
    });
    expect(outOfRange.success).toBe(false);

    const tooMany = createEventSchema.safeParse({
      ...baseEvent,
      showtimeSlots: Array.from({ length: MAX_SHOWTIME_SLOTS + 1 }, (_, i) => ({
        dateTime: new Date(Date.UTC(2027, 5, 10, 0, i)).toISOString(),
      })),
    });
    expect(tooMany.success).toBe(false);
  });

  it('preserves endsAt and label in resolveShowtimeInputs and toShowtimeDto', () => {
    const input = createEventSchema.parse({
      ...baseEvent,
      showtimeSlots: [
        {
          dateTime: '2027-06-10T09:00:00.000Z',
          endsAt: '2027-06-10T11:00:00.000Z',
          label: 'Morning Session',
        },
      ],
    });
    const resolved = resolveShowtimeInputs(input);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].endsAt?.toISOString()).toBe('2027-06-10T11:00:00.000Z');
    expect(resolved[0].label).toBe('Morning Session');

    const dto = toShowtimeDto({
      id: 'st-1',
      eventId: 'ev-1',
      dateTime: resolved[0].dateTime,
      endsAt: resolved[0].endsAt,
      label: resolved[0].label,
      seatsAvailable: 100,
    });
    expect(dto.endsAt?.toISOString()).toBe('2027-06-10T11:00:00.000Z');
    expect(dto.label).toBe('Morning Session');
  });

  it('accepts valid local-timezone sessions on the final day when startDate/endDate are offset from UTC', () => {
    const istPayload = createEventSchema.safeParse({
      ...baseEvent,
      dateTime: '2026-12-22T19:00:00.000Z',
      startDate: '2026-12-22T18:30:00.000Z', // Dec 23 00:00 IST
      endDate: '2027-01-19T18:30:00.000Z',   // Jan 20 00:00 IST
      showtimeSlots: [
        { dateTime: '2026-12-22T19:00:00.000Z', label: '3D' },
        { dateTime: '2027-01-20T09:30:00.000Z', label: '3D' }, // Jan 20 15:00 IST
        { dateTime: '2027-01-20T13:15:00.000Z', label: '3D' }, // Jan 20 18:45 IST
      ],
    });
    expect(istPayload.success).toBe(true);

    const earlyMorningIst = createEventSchema.safeParse({
      ...baseEvent,
      dateTime: '2026-12-23T21:00:00.000Z',
      startDate: '2026-12-24T00:00:00.000Z',
      endDate: '2027-01-23T23:59:59.999Z',
      showtimeSlots: [
        { dateTime: '2026-12-23T21:00:00.000Z', label: '2D' }, // Dec 24 02:30 IST
        { dateTime: '2027-01-23T13:30:00.000Z', label: '2D' }, // Jan 23 19:00 IST
      ],
    });
    expect(earlyMorningIst.success).toBe(true);
  });
});
