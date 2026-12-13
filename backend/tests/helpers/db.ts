import { PrismaClient } from '@prisma/client';

export const testPrisma = new PrismaClient();

export async function resetDb(): Promise<void> {
  await testPrisma.bookedSeat.deleteMany();
  await testPrisma.booking.deleteMany();
  await testPrisma.seat.deleteMany();
  await testPrisma.ticketTier.deleteMany();
  await testPrisma.showtime.deleteMany();
  await testPrisma.event.deleteMany();
  await testPrisma.user.deleteMany();
}

export async function disconnectDb(): Promise<void> {
  await testPrisma.$disconnect();
}
