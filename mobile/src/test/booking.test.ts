import { describe, expect, it } from 'vitest';
import type { BookingItem, SeatItem } from '../types/api';
import {
  calculateSelectedSeatsTotal,
  extractShowFormatLabel,
  formatCurrency,
  formatDuration,
  formatEventDate,
  formatPaymentModeLabel,
  formatShowDateOnly,
  formatShowtimeOnly,
  getBookingQrPayload,
  getBookingSeatLabels,
  getCategoryFallbackImage,
  getEventLanguages,
  groupSeatsByRow,
  groupShowtimesByDate,
  groupSlotsByCinemaHall,
  resolveEventImageUrl,
  resolveSeatingMode,
} from '../utils/booking';

const sampleSeats: SeatItem[] = [
  {
    id: 's2',
    eventId: 'e1',
    rowLabel: 'B',
    seatNumber: 2,
    price: 50,
    status: 'AVAILABLE',
    heldByUserId: null,
    holdExpiresAt: null,
  },
  {
    id: 's1',
    eventId: 'e1',
    rowLabel: 'A',
    seatNumber: 2,
    price: 75,
    status: 'AVAILABLE',
    heldByUserId: null,
    holdExpiresAt: null,
  },
  {
    id: 's3',
    eventId: 'e1',
    rowLabel: 'A',
    seatNumber: 1,
    price: null,
    status: 'BOOKED',
    heldByUserId: null,
    holdExpiresAt: null,
  },
];

describe('booking utils', () => {
  it('formats currency safely', () => {
    expect(formatCurrency(42.5)).toBe('$42.50');
    expect(formatCurrency('100')).toBe('$100.00');
    expect(formatCurrency('invalid')).toBe('$0.00');
  });

  it('formats durationMinutes safely', () => {
    expect(formatDuration(169)).toBe('2h 49m');
    expect(formatDuration(120)).toBe('2h');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(0)).toBeNull();
  });

  it('resolves seating mode from event or seat list', () => {
    expect(resolveSeatingMode({ seatingMode: 'TIER_ONLY' }, sampleSeats)).toBe('TIER_ONLY');
    expect(resolveSeatingMode({ seatingMode: undefined }, [])).toBe('TIER_ONLY');
    expect(resolveSeatingMode({ seatingMode: undefined }, sampleSeats)).toBe('SEAT_MAP');
  });

  it('groups seats by row and sorts seat numbers ascending', () => {
    const rows = groupSeatsByRow(sampleSeats);
    expect(rows.map((r) => r.rowLabel)).toEqual(['A', 'B']);
    expect(rows[0].seats.map((s) => s.seatNumber)).toEqual([1, 2]);
  });

  it('calculates total for selected seats with fallback price', () => {
    expect(calculateSelectedSeatsTotal(['s1', 's3'], sampleSeats, 60)).toBe(135);
    expect(calculateSelectedSeatsTotal([], sampleSeats, 60)).toBe(0);
  });

  it('resolves relative, localhost, and fallback event image URLs', () => {
    const apiBase = 'http://10.129.189.21:4000/api';
    expect(
      resolveEventImageUrl({ category: 'CONCERT', imageUrl: '/uploads/poster.jpg' }, apiBase),
    ).toBe('http://10.129.189.21:4000/uploads/poster.jpg');

    expect(
      resolveEventImageUrl(
        { category: 'MOVIE', imageUrl: 'http://localhost:4000/uploads/movie.png' },
        apiBase,
      ),
    ).toBe('http://10.129.189.21:4000/uploads/movie.png');

    expect(
      resolveEventImageUrl({ category: 'TECH', imageUrl: null }, apiBase),
    ).toBe(getCategoryFallbackImage('TECH'));
  });

  it('groups showtimes by local date and sorts slots chronologically', () => {
    const day1Morning = new Date(2026, 11, 20, 10, 0).toISOString();
    const day1Evening = new Date(2026, 11, 20, 19, 0).toISOString();
    const day2Afternoon = new Date(2026, 11, 21, 15, 0).toISOString();

    const groups = groupShowtimesByDate([
      { id: 'st2', eventId: 'e1', dateTime: day1Evening, label: 'Night', seatsAvailable: 10 },
      { id: 'st3', eventId: 'e1', dateTime: day2Afternoon, label: null, seatsAvailable: 10 },
      { id: 'st1', eventId: 'e1', dateTime: day1Morning, label: 'Matinee', seatsAvailable: 10 },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].slots.map((s) => s.id)).toEqual(['st1', 'st2']);
    expect(groups[1].slots.map((s) => s.id)).toEqual(['st3']);
  });

  it('groups available slots by cinema hall and filters by language', () => {
    const langs = getEventLanguages('MOVIE');
    const halls = groupSlotsByCinemaHall(
      [
        { id: 's1', eventId: 'e1', dateTime: '2026-12-20T14:00:00.000Z', label: 'PVR IMAX · Hindi', seatsAvailable: 12 },
        { id: 's2', eventId: 'e1', dateTime: '2026-12-20T17:00:00.000Z', label: 'INOX Screen 2 · English', seatsAvailable: 8 },
        { id: 's3', eventId: 'e1', dateTime: '2026-12-20T20:00:00.000Z', label: 'PVR IMAX · Hindi', seatsAvailable: 0 },
      ],
      'Default Cinema',
      'Hindi',
      langs,
    );

    expect(halls).toHaveLength(1);
    expect(halls[0].hallName).toBe('PVR IMAX');
    expect(halls[0].slots.map((s) => s.id)).toEqual(['s1']);
  });

  it('builds QR payload and seat labels for a booking', () => {
    const booking: BookingItem = {
      id: 'b1',
      userId: 'u1',
      eventId: 'e1',
      tickets: 2,
      totalPrice: 120,
      status: 'CONFIRMED',
      bookedAt: '2026-12-17T10:00:00.000Z',
      createdAt: '2026-12-17T10:00:00.000Z',
      event: {
        id: 'e1',
        eventCode: 'EV1',
        name: 'Rock Night',
        description: null,
        venue: 'Arena',
        category: 'CONCERT',
        imageUrl: null,
        dateTime: '2026-12-20T18:00:00.000Z',
        releaseDate: '2026-12-01T00:00:00.000Z',
        ticketPrice: 60,
        totalSeats: 100,
        seatsAvailable: 98,
      },
      bookedSeats: [
        {
          id: 'bs1',
          bookingId: 'b1',
          eventId: 'e1',
          seatId: 's1',
          seat: sampleSeats[1],
        },
      ],
    };

    expect(getBookingSeatLabels(booking)).toEqual(['A2']);
    const parsed = JSON.parse(getBookingQrPayload(booking)) as {
      bookingId: string;
      seats: string[];
      totalPrice: number;
    };
    expect(parsed.bookingId).toBe('b1');
    expect(parsed.seats).toEqual(['A2']);
    expect(parsed.totalPrice).toBe(120);
  });

  it('formats payment modes and show dates safely', () => {
    expect(formatPaymentModeLabel('CARD')).toBe('Card');
    expect(formatPaymentModeLabel('upi')).toBe('UPI');
    expect(formatPaymentModeLabel('NET_BANKING')).toBe('Net Banking');
    expect(formatPaymentModeLabel('WALLET')).toBe('Wallet');
    expect(formatPaymentModeLabel(null)).toBe('Card');
    expect(formatPaymentModeLabel('Apple Pay')).toBe('Apple Pay');

    expect(formatShowDateOnly('not-a-date')).toBe('not-a-date');
    expect(formatShowDateOnly('2026-12-20T18:00:00.000Z')).toContain('2026');

    expect(formatShowtimeOnly()).toBe('');
    expect(formatShowtimeOnly('not-a-date')).toBe('not-a-date');
    expect(formatShowtimeOnly(undefined, '2026-12-20T18:00:00.000Z').length).toBeGreaterThan(0);

    expect(extractShowFormatLabel('10:00 AM (2D)')).toBe('2D');
    expect(extractShowFormatLabel('07:00 PM (3D IMAX)')).toBe('3D IMAX');
    expect(extractShowFormatLabel('02:00 PM (IMAX)')).toBe('IMAX');
    expect(extractShowFormatLabel('Default')).toBeNull();
    expect(extractShowFormatLabel(null)).toBeNull();
  });
});
