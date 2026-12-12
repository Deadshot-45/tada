import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';

interface SeedEvent {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  imageUrl: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
}

const SAMPLE_EVENTS: SeedEvent[] = [
  {
    eventCode: 'CONC-2027-01',
    name: 'Neon Sounds Festival',
    description: 'Three-stage electronic and indie live showcase with late-night headliners.',
    venue: 'Horizon Arena, Austin',
    category: 'CONCERT',
    imageUrl: '/images/events/neon-sounds.jpg',
    dateTime: new Date('2027-03-18T19:30:00.000Z'),
    ticketPrice: 45,
    totalSeats: 250,
    seatsAvailable: 24,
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
    ticketPrice: 22,
    totalSeats: 180,
    seatsAvailable: 42,
  },
  {
    eventCode: 'MOV-2027-08',
    name: 'Avengers: Doomsday (3D)',
    description: 'Opening-week Laser 3D screening with Dolby Atmos sound and multiple daily showtimes.',
    venue: 'Sapna Sangeeta Lumiere, Indore',
    category: 'MOVIE',
    imageUrl: '/images/events/avengers-doomsday.jpg',
    dateTime: new Date('2027-03-05T19:00:00.000Z'),
    ticketPrice: 18,
    totalSeats: 220,
    seatsAvailable: 64,
  },
  {
    eventCode: 'MOV-2027-09',
    name: 'Dune: Messiah (Laser 3D)',
    description: 'Premiere auditorium screening in English, Hindi, Tamil, and Telugu with BOX & ROYAL seating.',
    venue: 'PVR IMAX, Mumbai',
    category: 'MOVIE',
    imageUrl: '/images/events/dune-messiah.jpg',
    dateTime: new Date('2027-04-16T20:15:00.000Z'),
    ticketPrice: 20,
    totalSeats: 200,
    seatsAvailable: 55,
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
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {
        name: eventFields.name,
        description: eventFields.description,
        venue: eventFields.venue,
        category: eventFields.category,
        dateTime: eventFields.dateTime,
        ticketPrice: eventFields.ticketPrice,
        totalSeats: eventFields.totalSeats,
        seatsAvailable: eventFields.seatsAvailable,
        images: {
          deleteMany: {},
          ...(imageUrl ? { create: [{ url: imageUrl, isCover: true }] } : {}),
        },
      },
      create: {
        ...eventFields,
        ...(imageUrl ? { images: { create: [{ url: imageUrl, isCover: true }] } } : {}),
      },
    });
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
