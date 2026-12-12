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
};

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

  const seatDefinitions = buildSeatDefinitions(summary.totalSeats, 0, input.seatTiers);

  try {
    const created = await prisma.event.create({
      data: {
        eventCode,
        name: input.name,
        description: input.description ?? null,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        ticketPrice: summary.ticketPrice,
        totalSeats: summary.totalSeats,
        seatsAvailable: summary.totalSeats,
        ...(input.seatTiers ? { seatTiers: input.seatTiers } : {}),
        ...(input.showtimes ? { showtimes: input.showtimes } : {}),
        ...(imagesToCreate.length > 0
          ? { images: { create: imagesToCreate } }
          : {}),
        seats: {
          createMany: {
            data: seatDefinitions,
          },
        },
      },
      include: eventInclude,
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
