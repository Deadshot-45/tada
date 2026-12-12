import { Prisma, type Event } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import type { CreateEventInput, SearchEventsInput, UpdateEventInput } from './events.schema.js';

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

export async function createEvent(input: CreateEventInput): Promise<Event> {
  try {
    return await prisma.event.create({
      data: {
        eventCode: input.eventCode,
        name: input.name,
        description: input.description ?? null,
        venue: input.venue,
        category: input.category,
        imageUrl: input.imageUrl ?? null,
        dateTime: input.dateTime,
        ticketPrice: input.ticketPrice,
        totalSeats: input.totalSeats,
        seatsAvailable: input.totalSeats,
      },
    });
  } catch (err) {
    mapPrismaEventError(err);
  }
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
  try {
    return await prisma.event.update({
      where: { id },
      data: input,
    });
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

export async function listEvents(): Promise<Event[]> {
  return prisma.event.findMany({
    orderBy: { dateTime: 'asc' },
  });
}

export async function getEventById(id: string): Promise<Event> {
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  return event;
}

export async function searchEvents(filters: SearchEventsInput): Promise<Event[]> {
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

  return prisma.event.findMany({
    where,
    orderBy: { dateTime: 'asc' },
  });
}
