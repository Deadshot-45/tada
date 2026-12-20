import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import {
  buildPaginationMeta,
  resolvePaginationParams,
  type PaginationMeta,
  type PaginationQueryInput,
} from '../../lib/pagination.js';
import { buildSeatDefinitions } from '../seats/seats.service.js';
import {
  toEventImageDto,
  toShowtimeDto,
  toTicketTierDto,
  type EventDetailDto,
  type EventListItemDto,
  type EventResponseDto,
  type SpotlightTagDto,
} from '../../dto/events.dto.js';
import type {
  CreateEventInput,
  SearchEventsInput,
  SeatTierInput,
  UpdateEventInput,
} from './events.schema.js';

export function isMovieEvent(category?: string | null): boolean {
  if (!category) return false;
  const normalized = category.trim().toUpperCase();
  return normalized === 'MOVIE' || normalized === 'MOVIES';
}

export function resolveMovieReleaseDate(
  category: string,
  releaseDate: Date | null | undefined,
): Date | null {
  return isMovieEvent(category) ? (releaseDate ?? null) : null;
}

export function resolveMovieDurationMinutes(
  category: string,
  durationMinutes: number | null | undefined,
): number | null {
  return isMovieEvent(category) ? (durationMinutes ?? null) : null;
}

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

const eventListInclude = {
  images: {
    orderBy: [{ isCover: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  showtimeSlots: {
    orderBy: { dateTime: 'asc' as const },
  },
  _count: {
    select: {
      bookings: {
        where: { status: 'CONFIRMED' as const },
      },
    },
  },
};

const eventDetailInclude = {
  images: {
    orderBy: [{ isCover: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  showtimeSlots: {
    orderBy: { dateTime: 'asc' as const },
  },
};

const eventInclude = {
  ...eventListInclude,
  showtimeSlots: {
    orderBy: { dateTime: 'asc' as const },
  },
  ticketTiers: {
    orderBy: { sortOrder: 'asc' as const },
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

function normalizeGoogleMapsUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function resolveShowtimeInputs(
  input: CreateEventInput,
): Array<{ dateTime: Date; endsAt: Date | null; label: string | null }> {
  if (input.showtimeSlots && input.showtimeSlots.length > 0) {
    return input.showtimeSlots.map((slot) => ({
      dateTime: slot.dateTime,
      endsAt: slot.endsAt ?? null,
      label: slot.label ?? null,
    }));
  }

  if (input.showtimes && input.showtimes.length > 0) {
    const start = new Date(input.startDate ?? input.dateTime);
    const end = new Date(input.endDate ?? start);
    start.setUTCHours(0, 0, 0, 0);
    end.setUTCHours(0, 0, 0, 0);

    const slots: Array<{ dateTime: Date; endsAt: Date | null; label: string | null }> = [];
    const seen = new Set<string>();
    const cursor = new Date(start);
    let guard = 0;
    while (cursor <= end && guard < 31) {
      for (const slot of input.showtimes) {
        const dt = parseTimeOnDate(cursor, slot.time);
        const key = dt.toISOString();
        if (!seen.has(key)) {
          seen.add(key);
          slots.push({ dateTime: dt, endsAt: null, label: slot.format.trim() });
        }
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard += 1;
    }
    if (slots.length > 0) return slots;
  }

  return [{ dateTime: input.dateTime, endsAt: null, label: null }];
}

export type SpotlightTag = SpotlightTagDto;

type EventWithImages = Prisma.EventGetPayload<{ include: typeof eventInclude }>;
type EventDetailPayload = Prisma.EventGetPayload<{ include: typeof eventDetailInclude }>;
type EventListPayload = Prisma.EventGetPayload<{ include: typeof eventListInclude }>;

export type EventResponse = EventResponseDto;
export type EventListResponse = EventListItemDto;

function computePopularityScore(event: EventListPayload): number {
  const confirmedBookings = event._count?.bookings ?? 0;
  const bookedSeats = Math.max(0, event.totalSeats - event.seatsAvailable);
  const occupancy = event.totalSeats > 0 ? bookedSeats / event.totalSeats : 0;
  return confirmedBookings * 10 + occupancy * 100;
}

function resolveSpotlightTag(event: EventListPayload, now: Date): SpotlightTag | null {
  if (event.dateTime <= now || event.seatsAvailable <= 0) {
    return null;
  }
  const confirmedBookings = event._count?.bookings ?? 0;
  const bookedSeats = Math.max(0, event.totalSeats - event.seatsAvailable);
  const occupancy = event.totalSeats > 0 ? bookedSeats / event.totalSeats : 0;

  if (occupancy >= 0.65) return 'SELLING_FAST';
  if (confirmedBookings >= 2 || occupancy >= 0.25) return 'TRENDING';
  if (confirmedBookings >= 1 || occupancy > 0) return 'POPULAR';
  return null;
}

function serializeEventListItem(
  event: EventListPayload,
  overrideTag?: SpotlightTag | null,
): EventListItemDto {
  const cover = (event.images ?? []).find((img) => img.isCover) ?? event.images?.[0];
  const images = (event.images ?? []).map(toEventImageDto);
  const now = new Date();
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description ?? null,
    venue: event.venue,
    venueAddress: event.venueAddress,
    googleMapsUrl: event.googleMapsUrl ?? null,
    category: event.category,
    seatingMode: event.seatingMode,
    imageUrl: cover?.url ?? null,
    images,
    dateTime: event.dateTime,
    startDate: event.startDate ?? null,
    endDate: event.endDate ?? null,
    releaseDate: resolveMovieReleaseDate(event.category, event.releaseDate),
    durationMinutes: resolveMovieDurationMinutes(event.category, event.durationMinutes),
    ticketPrice: event.ticketPrice,
    totalSeats: event.totalSeats,
    seatsAvailable: event.seatsAvailable,
    showtimeSlots: (event.showtimeSlots ?? []).map(toShowtimeDto),
    spotlightTag: overrideTag !== undefined ? overrideTag : resolveSpotlightTag(event, now),
  };
}

function serializeEventDetail(event: EventDetailPayload): EventDetailDto {
  const images = (event.images ?? []).map(toEventImageDto);
  const cover = images.find((img) => img.isCover) ?? images[0];
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description ?? null,
    venue: event.venue,
    venueAddress: event.venueAddress,
    googleMapsUrl: event.googleMapsUrl ?? null,
    category: event.category,
    seatingMode: event.seatingMode,
    imageUrl: cover?.url ?? null,
    images,
    dateTime: event.dateTime,
    startDate: event.startDate ?? null,
    endDate: event.endDate ?? null,
    releaseDate: resolveMovieReleaseDate(event.category, event.releaseDate),
    durationMinutes: resolveMovieDurationMinutes(event.category, event.durationMinutes),
    ticketPrice: event.ticketPrice,
    totalSeats: event.totalSeats,
    seatsAvailable: event.seatsAvailable,
    seatTiers: event.seatTiers ?? null,
    showtimeSlots: (event.showtimeSlots ?? []).map(toShowtimeDto),
  };
}

function serializeEvent(
  event: EventWithImages,
  overrideTag?: SpotlightTag | null,
): EventResponse {
  const images = (event.images ?? []).map(toEventImageDto);
  const cover = images.find((img) => img.isCover) ?? images[0];
  const now = new Date();
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description ?? null,
    venue: event.venue,
    venueAddress: event.venueAddress,
    googleMapsUrl: event.googleMapsUrl ?? null,
    category: event.category,
    seatingMode: event.seatingMode,
    imageUrl: cover?.url ?? null,
    images,
    dateTime: event.dateTime,
    startDate: event.startDate ?? null,
    endDate: event.endDate ?? null,
    releaseDate: resolveMovieReleaseDate(event.category, event.releaseDate),
    durationMinutes: resolveMovieDurationMinutes(event.category, event.durationMinutes),
    ticketPrice: event.ticketPrice,
    totalSeats: event.totalSeats,
    seatsAvailable: event.seatsAvailable,
    seatTiers: event.seatTiers ?? null,
    ticketTiers: (event.ticketTiers ?? []).map(toTicketTierDto),
    showtimeSlots: (event.showtimeSlots ?? []).map(toShowtimeDto),
    confirmedBookings: event._count?.bookings ?? 0,
    spotlightTag: overrideTag !== undefined ? overrideTag : resolveSpotlightTag(event, now),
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
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(',') : String(err.meta?.target ?? '');
      if (target.includes('dateTime') || target.includes('eventId')) {
        throw new AppError(409, 'A showtime already exists for this event at that date and time');
      }
      throw new AppError(409, 'Event code already exists');
    }
    if (err.code === 'P2025') {
      throw new AppError(404, 'Event not found');
    }
  }
  throw err;
}

function buildDefaultTierOnlyTiers(totalSeats: number, basePrice: number): SeatTierInput[] {
  const frontCount = Math.max(1, Math.floor(totalSeats * 0.25));
  const middleCount = Math.max(1, Math.floor(totalSeats * 0.35));
  const backCount = Math.max(1, totalSeats - frontCount - middleCount);
  if (frontCount + middleCount >= totalSeats) {
    return [
      { name: 'Front', seats: Math.max(1, Math.floor(totalSeats / 3)), price: Number((basePrice * 1.5).toFixed(2)) },
      { name: 'Middle', seats: Math.max(1, Math.floor(totalSeats / 3)), price: Number((basePrice * 1.2).toFixed(2)) },
      { name: 'Back', seats: Math.max(1, totalSeats - 2 * Math.max(1, Math.floor(totalSeats / 3))), price: basePrice },
    ];
  }
  return [
    { name: 'Front', seats: frontCount, price: Number((basePrice * 1.5).toFixed(2)) },
    { name: 'Middle', seats: middleCount, price: Number((basePrice * 1.2).toFixed(2)) },
    { name: 'Back', seats: backCount, price: basePrice },
  ];
}

export async function createEvent(input: CreateEventInput): Promise<EventResponse> {
  const imagesToCreate = normalizeInputImages(input.imageUrl, input.images);
  const eventCode = input.eventCode?.trim() || generateEventCode(input.category, input.dateTime);
  const seatingMode = input.seatingMode ?? 'SEAT_MAP';
  const effectiveTiers =
    input.seatTiers && input.seatTiers.length > 0
      ? input.seatTiers
      : seatingMode === 'TIER_ONLY'
        ? buildDefaultTierOnlyTiers(input.totalSeats, input.ticketPrice)
        : undefined;
  const summary = resolveSeatSummary(input.totalSeats, input.ticketPrice, effectiveTiers);
  const resolvedSlots = resolveShowtimeInputs(input);
  const seatDefinitions =
    seatingMode === 'SEAT_MAP'
      ? buildSeatDefinitions(summary.totalSeats, 0, effectiveTiers)
      : [];

  try {
    const created = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          eventCode,
          name: input.name,
          description: input.description ?? null,
          venue: input.venue,
          venueAddress: input.venueAddress,
          googleMapsUrl: normalizeGoogleMapsUrl(input.googleMapsUrl),
          category: input.category,
          seatingMode,
          dateTime: input.dateTime,
          startDate: input.startDate ?? null,
          endDate: input.endDate ?? null,
          releaseDate: resolveMovieReleaseDate(input.category, input.releaseDate),
          durationMinutes: resolveMovieDurationMinutes(input.category, input.durationMinutes),
          ticketPrice: summary.ticketPrice,
          totalSeats: summary.totalSeats,
          seatsAvailable: summary.totalSeats * resolvedSlots.length,
          ...(effectiveTiers ? { seatTiers: effectiveTiers } : {}),
          ...(input.showtimes ? { showtimes: input.showtimes } : {}),
          ...(imagesToCreate.length > 0
            ? { images: { create: imagesToCreate } }
            : {}),
        },
      });

      const tiersToCreate =
        effectiveTiers && effectiveTiers.length > 0
          ? effectiveTiers
          : [{ name: 'General', seats: summary.totalSeats, price: summary.ticketPrice }];

      for (const slot of resolvedSlots) {
        const showtime = await tx.showtime.create({
          data: {
            eventId: event.id,
            dateTime: slot.dateTime,
            endsAt: slot.endsAt,
            label: slot.label,
            seatsAvailable: summary.totalSeats,
          },
        });

        const createdTiers: Array<{ id: string; capacity: number }> = [];
        for (let i = 0; i < tiersToCreate.length; i++) {
          const t = tiersToCreate[i];
          const tier = await tx.ticketTier.create({
            data: {
              eventId: event.id,
              showtimeId: showtime.id,
              name: t.name,
              price: t.price,
              capacity: t.seats,
              seatsAvailable: t.seats,
              sortOrder: i,
            },
          });
          createdTiers.push({ id: tier.id, capacity: t.seats });
        }

        if (seatingMode === 'SEAT_MAP' && seatDefinitions.length > 0) {
          const tierIdByIndex: Array<string | null> = [];
          for (const t of createdTiers) {
            for (let k = 0; k < t.capacity; k++) tierIdByIndex.push(t.id);
          }
          await tx.seat.createMany({
            data: seatDefinitions.map((s, idx) => ({
              ...s,
              eventId: event.id,
              showtimeId: showtime.id,
              tierId: tierIdByIndex[idx] ?? null,
            })),
          });
        }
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

async function createShowtimeWithInventory(
  tx: Prisma.TransactionClient,
  params: {
    eventId: string;
    slot: { dateTime: Date; endsAt: Date | null; label: string | null };
    seatingMode: 'SEAT_MAP' | 'TIER_ONLY';
    totalSeats: number;
    tiersToCreate: Array<{ name: string; seats: number; price: number }>;
    seatDefinitions: ReturnType<typeof buildSeatDefinitions>;
  },
): Promise<void> {
  const showtime = await tx.showtime.create({
    data: {
      eventId: params.eventId,
      dateTime: params.slot.dateTime,
      endsAt: params.slot.endsAt,
      label: params.slot.label,
      seatsAvailable: params.totalSeats,
    },
  });

  const createdTiers: Array<{ id: string; capacity: number }> = [];
  for (let i = 0; i < params.tiersToCreate.length; i += 1) {
    const t = params.tiersToCreate[i];
    const tier = await tx.ticketTier.create({
      data: {
        eventId: params.eventId,
        showtimeId: showtime.id,
        name: t.name,
        price: t.price,
        capacity: t.seats,
        seatsAvailable: t.seats,
        sortOrder: i,
      },
    });
    createdTiers.push({ id: tier.id, capacity: t.seats });
  }

  if (params.seatingMode === 'SEAT_MAP' && params.seatDefinitions.length > 0) {
    const tierIdByIndex: Array<string | null> = [];
    for (const t of createdTiers) {
      for (let k = 0; k < t.capacity; k += 1) tierIdByIndex.push(t.id);
    }
    await tx.seat.createMany({
      data: params.seatDefinitions.map((s, idx) => ({
        ...s,
        eventId: params.eventId,
        showtimeId: showtime.id,
        tierId: tierIdByIndex[idx] ?? null,
      })),
    });
  }
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<EventResponse> {
  const {
    imageUrl,
    images,
    releaseDate,
    durationMinutes,
    googleMapsUrl,
    showtimeSlots,
    ...scalarData
  } = input;
  const hasImageUpdate = imageUrl !== undefined || images !== undefined;
  const nextImages = hasImageUpdate ? normalizeInputImages(imageUrl, images) : [];
  const isNonMovieCategoryUpdate =
    scalarData.category !== undefined && !isMovieEvent(scalarData.category);
  const nextReleaseDate = isNonMovieCategoryUpdate ? null : releaseDate;
  const nextDurationMinutes = isNonMovieCategoryUpdate ? null : durationMinutes;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.event.findUnique({
        where: { id },
        include: {
          showtimeSlots: {
            include: {
              _count: {
                select: {
                  bookings: true,
                  seats: { where: { status: { in: ['BOOKED', 'HELD'] } } },
                },
              },
            },
            orderBy: { dateTime: 'asc' },
          },
        },
      });
      if (!existing) {
        throw new AppError(404, 'Event not found');
      }

      const effectiveStartDate = scalarData.startDate ?? existing.startDate;
      const effectiveEndDate = scalarData.endDate ?? existing.endDate;
      if (effectiveStartDate && effectiveEndDate) {
        const startDay = new Date(effectiveStartDate);
        const endDay = new Date(effectiveEndDate);
        startDay.setUTCHours(0, 0, 0, 0);
        endDay.setUTCHours(0, 0, 0, 0);
        if (endDay < startDay) {
          throw new AppError(400, 'End date cannot be earlier than start date');
        }
      }

      await tx.event.update({
        where: { id },
        data: {
          ...scalarData,
          ...(googleMapsUrl !== undefined
            ? { googleMapsUrl: normalizeGoogleMapsUrl(googleMapsUrl) }
            : {}),
          ...(nextReleaseDate !== undefined ? { releaseDate: nextReleaseDate } : {}),
          ...(nextDurationMinutes !== undefined
            ? { durationMinutes: nextDurationMinutes }
            : {}),
          ...(hasImageUpdate
            ? {
                images: {
                  deleteMany: {},
                  ...(nextImages.length > 0 ? { create: nextImages } : {}),
                },
              }
            : {}),
        },
      });

      if (showtimeSlots) {
        const requestedByTime = new Map(
          showtimeSlots.map((slot) => [slot.dateTime.getTime(), slot]),
        );
        const existingByTime = new Map(
          existing.showtimeSlots.map((slot) => [slot.dateTime.getTime(), slot]),
        );

        const toRemove = existing.showtimeSlots.filter(
          (slot) => !requestedByTime.has(slot.dateTime.getTime()),
        );
        const protectedRemovals = toRemove.filter(
          (slot) => slot._count.bookings > 0 || slot._count.seats > 0,
        );
        if (protectedRemovals.length > 0) {
          const affected = protectedRemovals
            .map((slot) => slot.dateTime.toISOString())
            .join(', ');
          throw new AppError(
            409,
            `Cannot remove session(s) with existing bookings or active holds: ${affected}. Keep them in the schedule or cancel bookings first.`,
          );
        }

        if (toRemove.length > 0) {
          await tx.showtime.deleteMany({
            where: { id: { in: toRemove.map((slot) => slot.id) } },
          });
        }

        for (const existingSlot of existing.showtimeSlots) {
          const reqSlot = requestedByTime.get(existingSlot.dateTime.getTime());
          if (!reqSlot) continue;
          const nextEndsAt = reqSlot.endsAt ?? null;
          const nextLabel = reqSlot.label ?? null;
          const endsAtChanged =
            (existingSlot.endsAt?.getTime() ?? null) !== (nextEndsAt?.getTime() ?? null);
          const labelChanged = (existingSlot.label ?? null) !== nextLabel;
          if (endsAtChanged || labelChanged) {
            await tx.showtime.update({
              where: { id: existingSlot.id },
              data: { endsAt: nextEndsAt, label: nextLabel },
            });
          }
        }

        const toAdd = showtimeSlots.filter(
          (slot) => !existingByTime.has(slot.dateTime.getTime()),
        );
        if (toAdd.length > 0) {
          const seatingMode = scalarData.seatingMode ?? existing.seatingMode;
          const rawExistingTiers = Array.isArray(existing.seatTiers)
            ? (existing.seatTiers as unknown as SeatTierInput[])
            : undefined;
          const effectiveTiers =
            scalarData.seatTiers && scalarData.seatTiers.length > 0
              ? scalarData.seatTiers
              : rawExistingTiers && rawExistingTiers.length > 0
                ? rawExistingTiers
                : undefined;
          const tiersToCreate =
            effectiveTiers && effectiveTiers.length > 0
              ? effectiveTiers
              : [
                  {
                    name: 'General',
                    seats: existing.totalSeats,
                    price: Number(scalarData.ticketPrice ?? existing.ticketPrice),
                  },
                ];
          const seatDefinitions =
            seatingMode === 'SEAT_MAP'
              ? buildSeatDefinitions(existing.totalSeats, 0, effectiveTiers)
              : [];

          for (const slot of toAdd) {
            await createShowtimeWithInventory(tx, {
              eventId: id,
              slot: {
                dateTime: slot.dateTime,
                endsAt: slot.endsAt ?? null,
                label: slot.label ?? null,
              },
              seatingMode,
              totalSeats: existing.totalSeats,
              tiersToCreate,
              seatDefinitions,
            });
          }
        }

        const aggregate = await tx.showtime.aggregate({
          where: { eventId: id },
          _sum: { seatsAvailable: true },
        });
        await tx.event.update({
          where: { id },
          data: { seatsAvailable: aggregate._sum.seatsAvailable ?? 0 },
        });
      }

      return tx.event.findUniqueOrThrow({
        where: { id },
        include: eventInclude,
      });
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

export async function listEvents(): Promise<EventListItemDto[]> {
  const events = await prisma.event.findMany({
    include: eventListInclude,
    orderBy: { dateTime: 'asc' },
  });
  return events.map((event) => serializeEventListItem(event));
}

export async function listFeaturedEvents(
  limit = 5,
  venue?: string,
): Promise<EventListItemDto[]> {
  const safeLimit = Math.min(20, Math.max(1, limit));
  const trimmedVenue = venue?.trim();
  const now = new Date();
  const upcoming = await prisma.event.findMany({
    where: {
      dateTime: { gt: now },
      seatsAvailable: { gt: 0 },
      ...(trimmedVenue
        ? { venue: { contains: trimmedVenue, mode: 'insensitive' as const } }
        : {}),
    },
    include: eventListInclude,
    orderBy: { dateTime: 'asc' },
  });

  const scored = upcoming
    .map((event) => ({
      event,
      score: computePopularityScore(event),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.event.dateTime.getTime() - b.event.dateTime.getTime();
    });

  const popularOnly = scored.filter((item) => item.score > 0);
  if (popularOnly.length > 0) {
    return popularOnly.slice(0, safeLimit).map(({ event }) => serializeEventListItem(event));
  }

  return scored
    .slice(0, safeLimit)
    .map(({ event }) => serializeEventListItem(event, 'FEATURED'));
}

export interface PaginatedEventsResult {
  events: EventListItemDto[];
  pagination: PaginationMeta;
}

export async function listEventsPaginated(
  query: PaginationQueryInput,
): Promise<PaginatedEventsResult> {
  const { page, limit, skip } = resolvePaginationParams(query);
  const [total, events] = await Promise.all([
    prisma.event.count(),
    prisma.event.findMany({
      include: eventListInclude,
      orderBy: { dateTime: 'asc' },
      skip,
      take: limit,
    }),
  ]);
  return {
    events: events.map((event) => serializeEventListItem(event)),
    pagination: buildPaginationMeta(total, page, limit),
  };
}

export async function getEventById(id: string): Promise<EventDetailDto> {
  const event = await prisma.event.findUnique({
    where: { id },
    include: eventDetailInclude,
  });
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  return serializeEventDetail(event);
}

function buildEventSearchWhere(filters: SearchEventsInput): Prisma.EventWhereInput {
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

  return where;
}

export async function searchEvents(filters: SearchEventsInput): Promise<EventListItemDto[]> {
  const where = buildEventSearchWhere(filters);
  const events = await prisma.event.findMany({
    where,
    include: eventListInclude,
    orderBy: { dateTime: 'asc' },
  });
  return events.map((event) => serializeEventListItem(event));
}

export async function searchEventsPaginated(
  filters: SearchEventsInput,
): Promise<PaginatedEventsResult> {
  const where = buildEventSearchWhere(filters);
  const { page, limit, skip } = resolvePaginationParams({
    page: filters.page,
    limit: filters.limit,
  });

  const [total, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      include: eventListInclude,
      orderBy: { dateTime: 'asc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    events: events.map((event) => serializeEventListItem(event)),
    pagination: buildPaginationMeta(total, page, limit),
  };
}
