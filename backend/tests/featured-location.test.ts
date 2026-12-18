import { beforeEach, describe, expect, it, vi } from 'vitest';

const findManyMock = vi.fn();
const findUniqueMock = vi.fn();

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    event: {
      findMany: findManyMock,
      findUnique: findUniqueMock,
    },
  },
}));

describe('listFeaturedEvents location filtering', () => {
  beforeEach(() => {
    findManyMock.mockReset();
    findManyMock.mockResolvedValue([]);
    findUniqueMock.mockReset();
  });

  it('filters upcoming featured events by venue/city when provided', async () => {
    const { listFeaturedEvents } = await import('../src/modules/events/events.service.js');
    await listFeaturedEvents(5, ' Indore ');

    expect(findManyMock).toHaveBeenCalledTimes(1);
    const callArg = findManyMock.mock.calls[0][0] as {
      where: { venue?: { contains: string; mode: string } };
    };
    expect(callArg.where.venue).toEqual({
      contains: 'Indore',
      mode: 'insensitive',
    });
  });

  it('omits venue filter when no location is provided', async () => {
    const { listFeaturedEvents } = await import('../src/modules/events/events.service.js');
    await listFeaturedEvents(5);

    const callArg = findManyMock.mock.calls[0][0] as {
      where: { venue?: unknown };
    };
    expect(callArg.where.venue).toBeUndefined();
  });

  it('returns slim event list items without nested showtimeSlots, ticketTiers, seatTiers, or images arrays', async () => {
    findManyMock.mockResolvedValue([
      {
        id: 'e1',
        eventCode: 'MOV-2027-08',
        name: 'Avengers: Doomsday (3D)',
        description: 'Laser 3D',
        venue: 'Sapna Sangeeta Lumiere, Indore',
        category: 'MOVIE',
        seatingMode: 'SEAT_MAP',
        dateTime: new Date('2027-03-05T19:00:00.000Z'),
        startDate: null,
        endDate: null,
        releaseDate: new Date('2026-12-18T00:00:00.000Z'),
        durationMinutes: 160,
        ticketPrice: '18',
        totalSeats: 30,
        seatsAvailable: 220,
        seatTiers: [{ name: 'Club', price: 18, seats: 10 }],
        images: [{ id: 'img1', url: '/images/events/avengers.jpg', isCover: true }],
        _count: { bookings: 0 },
      },
    ]);

    const { listFeaturedEvents } = await import('../src/modules/events/events.service.js');
    const [item] = await listFeaturedEvents(5, 'Indore');

    expect(item).toMatchObject({
      id: 'e1',
      eventCode: 'MOV-2027-08',
      name: 'Avengers: Doomsday (3D)',
      imageUrl: '/images/events/avengers.jpg',
      venue: 'Sapna Sangeeta Lumiere, Indore',
      category: 'MOVIE',
      seatsAvailable: 220,
      totalSeats: 30,
    });
    expect('images' in item).toBe(false);
    expect('seatTiers' in item).toBe(false);
    expect('ticketTiers' in item).toBe(false);
    expect('showtimeSlots' in item).toBe(false);
    expect('confirmedBookings' in item).toBe(false);
    expect('startDate' in item).toBe(false);
    expect('endDate' in item).toBe(false);
    expect('seatingMode' in item).toBe(false);
  });

  it('getEventById returns slim EventDetailDto without ticketTiers, confirmedBookings, startDate, endDate, or spotlightTag', async () => {
    findUniqueMock.mockResolvedValue({
      id: 'e1',
      eventCode: 'MOV-2027-08',
      name: 'Avengers: Doomsday (3D)',
      description: 'Laser 3D',
      venue: 'Sapna Sangeeta Lumiere, Indore',
      category: 'MOVIE',
      seatingMode: 'SEAT_MAP',
      dateTime: new Date('2027-03-05T19:00:00.000Z'),
      startDate: null,
      endDate: null,
      releaseDate: new Date('2026-12-18T00:00:00.000Z'),
      durationMinutes: 160,
      ticketPrice: '18',
      totalSeats: 30,
      seatsAvailable: 220,
      seatTiers: [{ name: 'Club', price: 18, seats: 10 }],
      images: [{ id: 'img1', url: '/images/events/avengers.jpg', isCover: true }],
      showtimeSlots: [
        {
          id: 'st1',
          eventId: 'e1',
          dateTime: new Date('2027-03-05T19:00:00.000Z'),
          label: '3D',
          seatsAvailable: 30,
        },
      ],
    });

    const { getEventById } = await import('../src/modules/events/events.service.js');
    const detail = await getEventById('e1');

    expect(detail.id).toBe('e1');
    expect(detail.showtimeSlots).toHaveLength(1);
    expect('ticketTiers' in detail).toBe(false);
    expect('confirmedBookings' in detail).toBe(false);
    expect('startDate' in detail).toBe(false);
    expect('endDate' in detail).toBe(false);
    expect('spotlightTag' in detail).toBe(false);
  });
});
