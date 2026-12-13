import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  buildPaginationMeta,
  paginationQuerySchema,
  resolvePaginationParams,
} from '../src/lib/pagination.js';

const prismaMock = vi.hoisted(() => ({
  event: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  booking: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
}));

vi.mock('../src/lib/prisma.js', () => ({
  prisma: prismaMock,
}));

import {
  listEventsPaginated,
  searchEventsPaginated,
} from '../src/modules/events/events.service.js';
import { getUserBookingsPaginated } from '../src/modules/bookings/bookings.service.js';

describe('Server-side pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computes skip, take, totalPages, and hasMore accurately', () => {
    const parsed = paginationQuerySchema.parse({ page: '2', limit: '15' });
    expect(resolvePaginationParams(parsed)).toEqual({ page: 2, limit: 15, skip: 15 });
    expect(buildPaginationMeta(32, 2, 15)).toEqual({
      page: 2,
      limit: 15,
      total: 32,
      totalPages: 3,
      hasMore: true,
    });
    expect(buildPaginationMeta(30, 2, 15)).toEqual({
      page: 2,
      limit: 15,
      total: 30,
      totalPages: 2,
      hasMore: false,
    });
  });

  it('returns paginated events with metadata from listEventsPaginated', async () => {
    prismaMock.event.count.mockResolvedValue(22);
    prismaMock.event.findMany.mockResolvedValue([
      { id: 'evt-11', name: 'Event 11', images: [], showtimeSlots: [], ticketTiers: [] },
    ]);

    const res = await listEventsPaginated({ page: 2, limit: 10 });

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
    expect(res.events).toHaveLength(1);
    expect(res.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 22,
      totalPages: 3,
      hasMore: true,
    });
  });

  it('returns paginated search results from searchEventsPaginated', async () => {
    prismaMock.event.count.mockResolvedValue(5);
    prismaMock.event.findMany.mockResolvedValue([]);

    const res = await searchEventsPaginated({ name: 'rock', page: 1, limit: 5 });

    expect(prismaMock.event.count).toHaveBeenCalledWith({
      where: { name: { contains: 'rock', mode: 'insensitive' } },
    });
    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 5 }),
    );
    expect(res.pagination).toEqual({
      page: 1,
      limit: 5,
      total: 5,
      totalPages: 1,
      hasMore: false,
    });
  });

  it('returns paginated user bookings from getUserBookingsPaginated', async () => {
    prismaMock.booking.count.mockResolvedValue(12);
    prismaMock.booking.findMany.mockResolvedValue([{ id: 'bk-6' }]);

    const res = await getUserBookingsPaginated('user-1', { page: 2, limit: 5 });

    expect(prismaMock.booking.count).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
    expect(prismaMock.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1' }, skip: 5, take: 5 }),
    );
    expect(res.pagination).toEqual({
      page: 2,
      limit: 5,
      total: 12,
      totalPages: 3,
      hasMore: true,
    });
  });
});
