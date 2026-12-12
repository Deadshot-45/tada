import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { buildSeatDefinitions } from '../seats/seats.service.js';
import type {
  CreateEventInput,
  SearchEventsInput,
  SeatTierInput,
  UpdateEventInput,
} from './events.schema.js';

export function generateEventCode(category: string, dateTime: Date): string {
  const prefix =
    category
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'EVT';
  const year = dateTime.getUTCFullYear();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function resolveSeatSummary(
  totalSeats: number,
  ticketPrice: number,
  seatTiers?: SeatTierInput[],
): { totalSeats: number; ticketPrice: number } {
  if (!seatTiers || seatTiers.length === 0) {
    return { totalSeats, ticketPrice };
  }
  const computedSeats = seatTiers.reduce((sum, tier) => sum + tier.seats, 0);
  const minPrice = Math.min(...seatTiers.map((tier) => tier.price));
  return { totalSeats: computedSeats, ticketPrice: minPrice };
}

const eventInclude = {
  images: {
    orderBy: [{ isCover: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  showtimeSlots: {
    orderBy: { dateTime: 'asc' as const },
  },
};

function parseTimeOnDate(baseDate: Date, timeStr: string): Date {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  const d = new Date(baseDate);
  if (!match) return d;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  d.setUTCHours(hours, minutes, 0, 0);
  return d;
}

function resolveShowtimeInputs(
  input: CreateEventInput,
): Array<{ dateTime: Date; label: string | null }> {
  if (input.showtimeSlots && input.showtimeSlots.length > 0) {
    return input.showtimeSlots.map((slot) => ({
      dateTime: slot.dateTime,
      label: slot.label ?? null,
    }));
  }

  if (input.showtimes && input.showtimes.length > 0) {
    const start = new Date(input.startDate ?? input.dateTime);
    const end = new Date(input.endDate ?? start);
    start.setUTCHours(0, 0, 0, 0);
    end.setUTCHours(0, 0, 0, 0);

    const slots: Array<{ dateTime: Date; label: string | null }> = [];
    const seen = new Set<string>();
    const cursor = new Date(start);
    let guard = 0;
    while (cursor <= end && guard < 31) {
      for (const slot of input.showtimes) {
        const dt = parseTimeOnDate(cursor, slot.time);
        const key = dt.toISOString();
        if (!seen.has(key)) {
          seen.add(key);
          slots.push({ dateTime: dt, label: `${slot.time} (${slot.format})` });
        }
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard += 1;
    }
    if (slots.length > 0) return slots;
  }

  return [{ dateTime: input.dateTime, label: null }];
}

type EventWithImages = Prisma.EventGetPayload<{ include: typeof eventInclude }>;

export interface EventResponse extends EventWithImages {
  imageUrl: string | null;
}

function serializeEvent(event: EventWithImages): EventResponse {
  const cover = event.images.find((img) => img.isCover) ?? event.images[0];
  return {
    ...event,
    imageUrl: cover?.url ?? null,
  };
}

function normalizeInputImages(
  imageUrl?: string,
  images?: Array<{ url: string; isCover?: boolean }>,
): Array<{ url: string; isCover: boolean }> {
  if (images && images.length > 0) {
    const hasCover = images.some((img) => img.isCover);
    return images.map((img, idx) => ({
      url: img.url,
      isCover: hasCover ? Boolean(img.isCover) : idx === 0,
    }));
  }
  if (imageUrl) {
    return [{ url: imageUrl, isCover: true }];
  }
  return [];
}

function mapPrismaEventError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      throw new AppError(409, 'Event code already exists');
    }
    if (err.code === 'P2025') {
      throw new AppError(404, 'Event not found');
    }
  }
  throw err;
}

export async function createEvent(input: CreateEventInput): Promise<EventResponse> {
  const imagesToCreate = normalizeInputImages(input.imageUrl, input.images);
  const eventCode = input.eventCode?.trim() || generateEventCode(input.category, input.dateTime);
  const summary = resolveSeatSummary(input.totalSeats, input.ticketPrice, input.seatTiers);
  const resolvedSlots = resolveShowtimeInputs(input);
  const seatDefinitions = buildSeatDefinitions(summary.totalSeats, 0, input.seatTiers);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          eventCode,
          name: input.name,
          description: input.description ?? null,
          venue: input.venue,
          category: input.category,
          dateTime: input.dateTime,
          startDate: input.startDate ?? null,
          endDate: input.endDate ?? null,
          ticketPrice: summary.ticketPrice,
          totalSeats: summary.totalSeats,
          seatsAvailable: summary.totalSeats * resolvedSlots.length,
          ...(input.seatTiers ? { seatTiers: input.seatTiers } : {}),
          ...(input.showtimes ? { showtimes: input.showtimes } : {}),
          ...(imagesToCreate.length > 0
            ? { images: { create: imagesToCreate } }
            : {}),
        },
      });

      for (const slot of resolvedSlots) {
        const showtime = await tx.showtime.create({
          data: {
            eventId: event.id,
            dateTime: slot.dateTime,
            label: slot.label,
            seatsAvailable: summary.totalSeats,
          },
        });
        await tx.seat.createMany({
          data: seatDefinitions.map((s) => ({
            ...s,
            eventId: event.id,
            showtimeId: showtime.id,
          })),
        });
      }

      return tx.event.findUniqueOrThrow({
        where: { id: event.id },
        include: eventInclude,
      });
    });

    return serializeEvent(created);
  } catch (err) {
    mapPrismaEventError(err);
  }
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<EventResponse> {
  const { imageUrl, images, ...scalarData } = input;
  const hasImageUpdate = imageUrl !== undefined || images !== undefined;
  const nextImages = hasImageUpdate ? normalizeInputImages(imageUrl, images) : [];

  try {
    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...scalarData,
        ...(hasImageUpdate
          ? {
              images: {
                deleteMany: {},
                ...(nextImages.length > 0 ? { create: nextImages } : {}),
              },
            }
          : {}),
      },
      include: eventInclude,
    });
    return serializeEvent(updated);
  } catch (err) {
    mapPrismaEventError(err);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  try {
    await prisma.event.delete({ where: { id } });
  } catch (err) {
    mapPrismaEventError(err);
  }
}

export async function listEvents(): Promise<EventResponse[]> {
  const events = await prisma.event.findMany({
    include: eventInclude,
    orderBy: { dateTime: 'asc' },
  });
  return events.map(serializeEvent);
}

export async function getEventById(id: string): Promise<EventResponse> {
  const event = await prisma.event.findUnique({
    where: { id },
    include: eventInclude,
  });
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  return serializeEvent(event);
}

export async function searchEvents(filters: SearchEventsInput): Promise<EventResponse[]> {
  const where: Prisma.EventWhereInput = {};

  if (filters.name) {
    where.name = { contains: filters.name, mode: 'insensitive' };
  }
  if (filters.venue) {
    where.venue = { contains: filters.venue, mode: 'insensitive' };
  }
  if (filters.category) {
    where.category = filters.category;
  }
  if (filters.startDate || filters.endDate) {
    where.dateTime = {
      ...(filters.startDate ? { gte: filters.startDate } : {}),
      ...(filters.endDate ? { lte: filters.endDate } : {}),
    };
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.ticketPrice = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    };
  }

  const events = await prisma.event.findMany({
    where,
    include: eventInclude,
    orderBy: { dateTime: 'asc' },
  });
  return events.map(serializeEvent);
}
