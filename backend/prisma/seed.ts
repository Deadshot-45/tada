import 'dotenv/config';
import bcrypt from 'bcryptjs';
import type { SeatingMode } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { buildSeatDefinitions } from '../src/modules/seats/seats.service.js';

interface SeedSeatTier {
  name: string;
  seats: number;
  price: number;
}

interface SeedShowtime {
  id: string;
  time: string;
  format: string;
}

interface SeedEvent {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  venueAddress?: string;
  googleMapsUrl?: string;
  category: string;
  seatingMode?: SeatingMode;
  imageUrl: string;
  dateTime: Date;
  releaseDate?: Date;
  durationMinutes?: number;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
  seatTiers?: SeedSeatTier[];
  showtimes?: SeedShowtime[];
}

const SAMPLE_EVENTS: SeedEvent[] = [
  {
    eventCode: 'CONC-2027-01',
    name: 'Neon Sounds Festival',
    description: 'Three-stage electronic and indie live showcase with late-night headliners.',
    venue: 'Horizon Arena, Austin',
    category: 'CONCERT',
    seatingMode: 'TIER_ONLY',
    imageUrl: '/images/events/neon-sounds.jpg',
    dateTime: new Date('2027-03-18T19:30:00.000Z'),
    ticketPrice: 45,
    totalSeats: 250,
    seatsAvailable: 250,
    seatTiers: [
      { name: 'Front', seats: 50, price: 85 },
      { name: 'Middle', seats: 100, price: 60 },
      { name: 'Back', seats: 100, price: 45 },
    ],
  },
  {
    eventCode: 'TECH-2027-02',
    name: 'Systems & Scale Summit',
    description: 'Hands-on engineering talks on distributed databases, reliability, and compilers.',
    venue: 'Moscone West, San Francisco',
    category: 'TECH',
    imageUrl: '/images/events/systems-summit.jpg',
    dateTime: new Date('2027-04-09T09:00:00.000Z'),
    ticketPrice: 120,
    totalSeats: 400,
    seatsAvailable: 142,
  },
  {
    eventCode: 'SPRT-2027-03',
    name: 'Metro Derby Championship',
    description: 'Prime-time stadium clash between the top two regional clubs.',
    venue: 'Founders Stadium, Chicago',
    category: 'SPORTS',
    imageUrl: '/images/events/metro-derby.jpg',
    dateTime: new Date('2027-05-02T18:00:00.000Z'),
    ticketPrice: 75,
    totalSeats: 500,
    seatsAvailable: 88,
  },
  {
    eventCode: 'THTR-2027-04',
    name: 'The Glass Orchestra',
    description: 'Contemporary stage drama with live chamber ensemble accompaniment.',
    venue: 'Lyric Playhouse, New York',
    category: 'THEATRE',
    imageUrl: '/images/events/glass-orchestra.jpg',
    dateTime: new Date('2027-05-21T20:00:00.000Z'),
    ticketPrice: 60,
    totalSeats: 180,
    seatsAvailable: 54,
    seatTiers: [
      { name: 'Balcony', seats: 60, price: 60 },
      { name: 'Royal', seats: 80, price: 85 },
      { name: 'Box', seats: 40, price: 110 },
    ],
  },
  {
    eventCode: 'CONF-2027-05',
    name: 'Design Craft Conference',
    description: 'Single-track sessions on typography, interaction design, and front-end craft.',
    venue: 'Civic Auditorium, Seattle',
    category: 'CONFERENCE',
    imageUrl: '/images/events/design-craft.jpg',
    dateTime: new Date('2027-06-14T10:00:00.000Z'),
    ticketPrice: 95,
    totalSeats: 300,
    seatsAvailable: 195,
  },
  {
    eventCode: 'CONC-2027-06',
    name: 'Midnight Acoustic Sessions',
    description: 'Intimate unplugged performances in a historic brick acoustic hall.',
    venue: 'Union Hall, Boston',
    category: 'CONCERT',
    imageUrl: '/images/events/midnight-acoustic.jpg',
    dateTime: new Date('2027-07-08T21:00:00.000Z'),
    ticketPrice: 38.5,
    totalSeats: 120,
    seatsAvailable: 16,
  },
  {
    eventCode: 'MOV-2027-07',
    name: 'Interstellar IMAX Re-Release',
    description: '70mm IMAX presentation with remastered spatial audio and reserved recliner seating.',
    venue: 'IMAX Dome, Los Angeles',
    category: 'MOVIE',
    imageUrl: '/images/events/interstellar-imax.jpg',
    dateTime: new Date('2027-02-20T18:30:00.000Z'),
    releaseDate: new Date('2014-11-07T00:00:00.000Z'),
    durationMinutes: 169,
    ticketPrice: 22,
    totalSeats: 30,
    seatsAvailable: 30,
    seatTiers: [
      { name: 'Standard', seats: 10, price: 22 },
      { name: 'Club', seats: 10, price: 30 },
      { name: 'Recliner', seats: 10, price: 42 },
    ],
    showtimes: [
      { id: '10am', time: '10:00 AM', format: '2D' },
      { id: '2pm', time: '02:00 PM', format: 'IMAX' },
      { id: '6pm', time: '06:30 PM', format: 'IMAX' },
      { id: '10pm', time: '10:00 PM', format: '2D' },
    ],
  },
  {
    eventCode: 'MOV-2027-08',
    name: 'Avengers: Doomsday (3D)',
    description: 'Opening-week Laser 3D screening with Dolby Atmos sound and multiple daily showtimes.',
    venue: 'Sapna Sangeeta Lumiere, Indore',
    category: 'MOVIE',
    imageUrl: '/images/events/avengers-doomsday.jpg',
    dateTime: new Date('2027-03-05T19:00:00.000Z'),
    releaseDate: new Date('2026-12-18T00:00:00.000Z'),
    durationMinutes: 160,
    ticketPrice: 18,
    totalSeats: 30,
    seatsAvailable: 30,
    seatTiers: [
      { name: 'Club', seats: 10, price: 18 },
      { name: 'Executive', seats: 10, price: 24 },
      { name: 'Recliner', seats: 10, price: 35 },
    ],
    showtimes: [
      { id: '9am', time: '09:30 AM', format: '3D' },
      { id: '1pm', time: '01:15 PM', format: '3D' },
      { id: '7pm', time: '07:00 PM', format: '3D' },
      { id: '9pm', time: '09:15 PM', format: '3D' },
    ],
  },
  {
    eventCode: 'MOV-2027-09',
    name: 'Dune: Messiah (Laser 3D)',
    description: 'Premiere auditorium screening in English, Hindi, Tamil, and Telugu with BOX & ROYAL seating.',
    venue: 'PVR IMAX, Mumbai',
    category: 'MOVIE',
    imageUrl: '/images/events/dune-messiah.jpg',
    dateTime: new Date('2027-04-16T20:15:00.000Z'),
    releaseDate: new Date('2026-12-18T00:00:00.000Z'),
    durationMinutes: 165,
    ticketPrice: 20,
    totalSeats: 30,
    seatsAvailable: 30,
    seatTiers: [
      { name: 'Classic', seats: 10, price: 20 },
      { name: 'Club', seats: 10, price: 28 },
      { name: 'Recliner', seats: 10, price: 40 },
    ],
    showtimes: [
      { id: '11am', time: '11:00 AM', format: '2D' },
      { id: '3pm', time: '03:30 PM', format: '3D' },
      { id: '8pm', time: '08:15 PM', format: 'IMAX' },
      { id: '10pm', time: '10:15 PM', format: '2D' },
    ],
  },
];

async function main(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@tada.dev';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!';
  const name = process.env.SEED_ADMIN_NAME ?? 'Admin User';

  const passwordHash = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: 'ADMIN',
    },
    create: {
      name,
      email,
      passwordHash,
      role: 'ADMIN',
    },
    select: {
      email: true,
      role: true,
    },
  });

  const demoUserPasswordHash = await bcrypt.hash(
    process.env.SEED_USER_PASSWORD ?? 'User123!',
    10,
  );

  const demoUser = await prisma.user.upsert({
    where: { email: 'user@tada.dev' },
    update: {
      name: 'Demo User',
      passwordHash: demoUserPasswordHash,
      role: 'USER',
    },
    create: {
      name: 'Demo User',
      email: 'user@tada.dev',
      passwordHash: demoUserPasswordHash,
      role: 'USER',
    },
    select: {
      email: true,
      role: true,
    },
  });

  for (const event of SAMPLE_EVENTS) {
    const { imageUrl, ...eventFields } = event;
    const isMovie = event.category === 'MOVIE';
    const seatingMode: SeatingMode = eventFields.seatingMode ?? 'SEAT_MAP';
    const upserted = await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {
        name: eventFields.name,
        description: eventFields.description,
        venue: eventFields.venue,
        venueAddress: eventFields.venueAddress ?? eventFields.venue,
        googleMapsUrl: eventFields.googleMapsUrl ?? null,
        category: eventFields.category,
        seatingMode,
        dateTime: eventFields.dateTime,
        releaseDate: eventFields.releaseDate ?? null,
        durationMinutes: eventFields.durationMinutes ?? null,
        ticketPrice: eventFields.ticketPrice,
        totalSeats: eventFields.totalSeats,
        ...(isMovie ? { seatTiers: [] as unknown as object } : {}),
        ...(eventFields.seatTiers ? { seatTiers: eventFields.seatTiers as unknown as object } : {}),
        ...(eventFields.showtimes ? { showtimes: eventFields.showtimes as unknown as object } : {}),
        images: {
          deleteMany: {},
          ...(imageUrl ? { create: [{ url: imageUrl, isCover: true }] } : {}),
        },
      },
      create: {
        ...eventFields,
        venueAddress: eventFields.venueAddress ?? eventFields.venue,
        googleMapsUrl: eventFields.googleMapsUrl ?? null,
        seatingMode,
        ...(eventFields.seatTiers ? { seatTiers: eventFields.seatTiers as unknown as object } : {}),
        ...(eventFields.showtimes ? { showtimes: eventFields.showtimes as unknown as object } : {}),
        ...(imageUrl ? { images: { create: [{ url: imageUrl, isCover: true }] } } : {}),
      },
    });

    const schedules = isMovie
      ? Array.from({ length: 2 }, (_, dayOffset) =>
          (eventFields.showtimes ?? []).map((slot) => {
            const [time, meridiem] = slot.time.split(' ');
            const [rawHour, minute] = time.split(':').map(Number);
            const hour = (rawHour % 12) + (meridiem === 'PM' ? 12 : 0);
            const dateTime = new Date(eventFields.dateTime);
            dateTime.setUTCDate(dateTime.getUTCDate() + dayOffset);
            dateTime.setUTCHours(hour, minute, 0, 0);
            return { dateTime, label: slot.format };
          }),
        ).flat()
      : [{
          dateTime: upserted.dateTime,
          label: eventFields.showtimes?.[0]?.format ?? 'Default',
        }];

    for (const schedule of schedules) {
      const showtime = await prisma.showtime.upsert({
        where: { eventId_dateTime: { eventId: upserted.id, dateTime: schedule.dateTime } },
        update: isMovie ? { label: schedule.label, seatsAvailable: 30 } : {},
        create: {
          eventId: upserted.id,
          dateTime: schedule.dateTime,
          label: schedule.label,
          seatsAvailable: isMovie ? 30 : upserted.totalSeats,
        },
      });

      const tiersInput = eventFields.seatTiers?.length
        ? eventFields.seatTiers
        : [
            {
              name: 'General',
              seats: isMovie ? 30 : upserted.totalSeats,
              price: Number(upserted.ticketPrice),
            },
          ];

      const existingTierRows = await prisma.ticketTier.findMany({
        where: { eventId: upserted.id, showtimeId: showtime.id },
        orderBy: { sortOrder: 'asc' },
      });

      const syncedTiers: Array<{ id: string; capacity: number; price: number }> = [];
      for (let i = 0; i < tiersInput.length; i++) {
        const t = tiersInput[i];
        const existing = existingTierRows[i];
        if (existing) {
          const updatedTier = await prisma.ticketTier.update({
            where: { id: existing.id },
            data: { name: t.name, price: t.price, capacity: t.seats, sortOrder: i },
          });
          syncedTiers.push({ id: updatedTier.id, capacity: t.seats, price: t.price });
        } else {
          const tier = await prisma.ticketTier.create({
            data: {
              eventId: upserted.id,
              showtimeId: showtime.id,
              name: t.name,
              price: t.price,
              capacity: t.seats,
              seatsAvailable: t.seats,
              sortOrder: i,
            },
          });
          syncedTiers.push({ id: tier.id, capacity: t.seats, price: t.price });
        }
      }

      if (seatingMode === 'SEAT_MAP') {
        const existingSeats = await prisma.seat.count({ where: { showtimeId: showtime.id } });
        if (isMovie && existingSeats !== 30) {
          const [bookings, unavailableSeats] = await Promise.all([
            prisma.booking.count({ where: { showtimeId: showtime.id } }),
            prisma.seat.count({
              where: { showtimeId: showtime.id, status: { not: 'AVAILABLE' } },
            }),
          ]);
          if (bookings === 0 && unavailableSeats === 0) {
            await prisma.seat.deleteMany({ where: { showtimeId: showtime.id } });
          }
        }
        const currentSeatRows = await prisma.seat.findMany({
          where: { showtimeId: showtime.id },
          orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
          select: { id: true },
        });
        const tierByIndex: Array<{ id: string; price: number }> = [];
        for (const t of syncedTiers) {
          for (let k = 0; k < t.capacity; k++) tierByIndex.push({ id: t.id, price: t.price });
        }

        if (currentSeatRows.length === 0 && upserted.totalSeats > 0) {
          const seatCount = isMovie ? 30 : upserted.totalSeats;
          const definitions = buildSeatDefinitions(seatCount, 0, eventFields.seatTiers);
          await prisma.seat.createMany({
            data: definitions.map((definition, idx) => ({
              ...definition,
              eventId: upserted.id,
              showtimeId: showtime.id,
              tierId: tierByIndex[idx]?.id ?? null,
              price: tierByIndex[idx] ? tierByIndex[idx].price : definition.price,
            })),
            skipDuplicates: true,
          });
        } else if (currentSeatRows.length > 0 && eventFields.seatTiers?.length) {
          let offset = 0;
          for (const t of syncedTiers) {
            const sliceIds = currentSeatRows.slice(offset, offset + t.capacity).map((s) => s.id);
            if (sliceIds.length > 0) {
              await prisma.seat.updateMany({
                where: { id: { in: sliceIds } },
                data: { tierId: t.id, price: t.price },
              });
            }
            offset += t.capacity;
          }
        }
      }
    }

    if (isMovie) {
      await prisma.showtime.deleteMany({
        where: {
          eventId: upserted.id,
          dateTime: { notIn: schedules.map(({ dateTime }) => dateTime) },
          bookings: { none: {} },
        },
      });
    }
  }

  console.log(`Seeded users: ${admin.email} (${admin.role}), ${demoUser.email} (${demoUser.role})`);
  console.log(`Seeded ${SAMPLE_EVENTS.length} sample events.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
