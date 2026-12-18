import { describe, expect, it } from 'vitest';
import {
  toBookingListItemDto,
  toBookingResponseDto,
  toSeatResponseDto,
  toUserResponseDto,
} from '../src/dto/index.js';

describe('Request and Response DTO mappers', () => {
  it('toUserResponseDto returns only id, name, email, role', () => {
    const raw = {
      id: 'u1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'USER' as const,
      passwordHash: 'secret-hash',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const dto = toUserResponseDto(raw);
    expect(Object.keys(dto).sort()).toEqual(['email', 'id', 'name', 'role']);
  });

  it('toSeatResponseDto strips createdAt and updatedAt', () => {
    const raw = {
      id: 's1',
      eventId: 'e1',
      showtimeId: 'st1',
      rowLabel: 'A',
      seatNumber: 1,
      price: 20,
      tierId: null,
      status: 'AVAILABLE' as const,
      heldByUserId: null,
      holdExpiresAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const dto = toSeatResponseDto(raw);
    expect('createdAt' in dto).toBe(false);
    expect('updatedAt' in dto).toBe(false);
    expect(dto.id).toBe('s1');
  });

  it('toBookingResponseDto returns only required booking, event summary, and transaction fields', () => {
    const now = new Date('2026-12-17T15:00:00.000Z');
    const dto = toBookingResponseDto({
      id: 'b1',
      userId: 'u1',
      eventId: 'e1',
      showtimeId: 'st1',
      tierId: null,
      tickets: 2,
      totalPrice: 44,
      status: 'CONFIRMED',
      bookedAt: now,
      cancelledAt: null,
      transactionId: 'TXN-123',
      paymentMode: 'CARD',
      paymentDetails: 'Visa •••• 4242',
      transactionAt: now,
      createdAt: now,
      updatedAt: now,
      event: {
        id: 'e1',
        eventCode: 'MOV-1',
        name: 'Interstellar',
        description: '70mm IMAX',
        venue: 'IMAX',
        category: 'MOVIE',
        dateTime: now,
        releaseDate: now,
        durationMinutes: 169,
        ticketPrice: 22,
        images: [{ url: '/poster.jpg', isCover: true }],
      } as never,
    });

    expect('createdAt' in dto).toBe(false);
    expect('updatedAt' in dto).toBe(false);
    expect('userId' in dto).toBe(false);
    expect('showtimeId' in dto).toBe(false);
    expect(dto.transactionId).toBe('TXN-123');
    expect(dto.event).toEqual({
      id: 'e1',
      name: 'Interstellar',
      venue: 'IMAX',
      category: 'MOVIE',
      dateTime: now,
      releaseDate: now,
      durationMinutes: 169,
      imageUrl: '/poster.jpg',
    });
  });

  it('toBookingListItemDto returns only the fields required by My Bookings list', () => {
    const now = new Date('2026-12-17T15:00:00.000Z');
    const item = toBookingListItemDto({
      id: 'b1',
      tickets: 1,
      totalPrice: 22,
      status: 'CONFIRMED',
      bookedAt: now,
      cancelledAt: null,
      userId: 'u1',
      eventId: 'e1',
      showtimeId: 'st1',
      transactionId: 'TXN-123',
      event: {
        id: 'e1',
        eventCode: 'MOV-2027-07',
        name: 'Interstellar IMAX Re-Release',
        description: '70mm IMAX',
        venue: 'IMAX Dome, Los Angeles',
        category: 'MOVIE',
        dateTime: now,
        releaseDate: now,
        durationMinutes: 169,
      },
      showtime: {
        id: 'st1',
        eventId: 'e1',
        dateTime: now,
        label: '2D',
        seatsAvailable: 29,
      },
      tier: { id: 't1', name: 'Club', price: 30 } as never,
      bookedSeats: [
        {
          id: 'bs1',
          bookingId: 'b1',
          eventId: 'e1',
          seatId: 's1',
          seat: { id: 's1', rowLabel: 'A', seatNumber: 3 },
        } as never,
      ],
    } as never);

    expect(Object.keys(item).sort()).toEqual([
      'bookedAt',
      'bookedSeats',
      'cancelledAt',
      'event',
      'id',
      'showtime',
      'status',
      'tickets',
      'tier',
      'totalPrice',
    ]);
    expect(item.bookedSeats).toEqual([
      { id: 'bs1', seat: { id: 's1', rowLabel: 'A', seatNumber: 3 } },
    ]);
  });
});
