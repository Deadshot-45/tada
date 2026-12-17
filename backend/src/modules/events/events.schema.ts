import { z } from 'zod';

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeImageUrl(value: string): boolean {
  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }
  if (SAFE_DATA_IMAGE_REGEX.test(value)) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2_000_000)
  .refine(isSafeImageUrl, {
    message: 'Image URL must be http(s), a relative path, or a valid base64 image',
  });

export const eventImageInputSchema = z.object({
  url: safeImageUrlSchema,
  isCover: z.boolean().optional(),
});

export const showtimeSlotSchema = z.object({
  id: z.string().trim().min(1).max(30),
  time: z.string().trim().min(1).max(30),
  format: z.string().trim().min(1).max(20),
});

export type ShowtimeSlotInput = z.infer<typeof showtimeSlotSchema>;

export const seatTierSchema = z.object({
  name: z.string().trim().min(1, 'Tier name is required').max(60),
  seats: z.coerce.number().int('Tier seats must be an integer').positive('Tier seats must be positive'),
  price: z.coerce.number().nonnegative('Tier price must be non-negative'),
  description: z.string().trim().max(240).optional(),
  perks: z.array(z.string().trim().min(1).max(100)).max(8).optional(),
});

export type SeatTierInput = z.infer<typeof seatTierSchema>;

export const showtimeInputSchema = z.object({
  dateTime: z.coerce.date(),
  label: z.string().trim().min(1).max(60).optional(),
});

export type ShowtimeInput = z.infer<typeof showtimeInputSchema>;

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1).max(50).optional(),
  name: z.string().trim().min(1, 'Name is required').max(150),
  description: z.string().trim().max(1000).optional(),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.string().trim().min(1, 'Category is required').max(60),
  imageUrl: safeImageUrlSchema.optional(),
  images: z.array(eventImageInputSchema).optional(),
  dateTime: z.coerce.date(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  releaseDate: z.coerce.date().optional(),
  durationMinutes: z.coerce
    .number()
    .int('Duration must be a whole number of minutes')
    .positive('Duration must be positive')
    .max(1000)
    .optional(),
  ticketPrice: z.coerce.number().nonnegative('Ticket price must be non-negative'),
  totalSeats: z.coerce.number().int('Total seats must be an integer').positive('Total seats must be positive'),
  seatingMode: z.enum(['SEAT_MAP', 'TIER_ONLY']).optional(),
  seatTiers: z.array(seatTierSchema).min(1).optional(),
  showtimes: z.array(showtimeSlotSchema).min(1).optional(),
  showtimeSlots: z.array(showtimeInputSchema).min(1).optional(),
});

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(1000).optional(),
    venue: z.string().trim().min(1).max(150).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    imageUrl: safeImageUrlSchema.optional(),
    images: z.array(eventImageInputSchema).optional(),
    dateTime: z.coerce.date().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    releaseDate: z.coerce.date().optional(),
    durationMinutes: z.coerce
      .number()
      .int('Duration must be a whole number of minutes')
      .positive('Duration must be positive')
      .max(1000)
      .optional(),
    ticketPrice: z.coerce.number().nonnegative().optional(),
    seatingMode: z.enum(['SEAT_MAP', 'TIER_ONLY']).optional(),
    seatTiers: z.array(seatTierSchema).min(1).optional(),
    showtimes: z.array(showtimeSlotSchema).min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  });

export const searchEventsSchema = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
