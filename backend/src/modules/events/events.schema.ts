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

export const MAX_SHOWTIME_SLOTS = 150;
export const MAX_SCHEDULE_DAYS = 31;

export function isValidGoogleMapsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl') return true;
    if (host === 'goo.gl' && parsed.pathname.startsWith('/maps')) return true;
    if (host === 'maps.google.com' || /^maps\.google\.[a-z.]+$/.test(host)) return true;
    if (
      (host === 'google.com' ||
        host === 'www.google.com' ||
        /^(www\.)?google\.[a-z.]+$/.test(host)) &&
      parsed.pathname.startsWith('/maps')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const optionalGoogleMapsUrlSchema = z
  .string()
  .trim()
  .max(500, 'Google Maps URL must be at most 500 characters')
  .refine(isValidGoogleMapsUrl, {
    message: 'Enter a valid Google Maps link (e.g. https://maps.google.com/... or https://maps.app.goo.gl/...)',
  })
  .optional()
  .or(z.literal(''));

function validateScheduleConstraints(
  data: {
    startDate?: Date;
    endDate?: Date;
    showtimeSlots?: Array<{ dateTime: Date; endsAt?: Date; label?: string }>;
  },
  ctx: z.RefinementCtx,
): void {
  if (data.startDate && data.endDate) {
    const startDay = new Date(data.startDate);
    const endDay = new Date(data.endDate);
    startDay.setUTCHours(0, 0, 0, 0);
    endDay.setUTCHours(0, 0, 0, 0);
    if (endDay < startDay) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date cannot be earlier than start date',
      });
    } else {
      const days =
        Math.floor((endDay.getTime() - startDay.getTime()) / (24 * 60 * 60 * 1000)) + 1;
      if (days > MAX_SCHEDULE_DAYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: `Schedule range cannot exceed ${MAX_SCHEDULE_DAYS} days`,
        });
      }
    }
  }

  if (data.showtimeSlots && data.showtimeSlots.length > 0) {
    const seen = new Set<string>();
    const startBound = data.startDate ? new Date(data.startDate) : null;
    const endBound = data.endDate ? new Date(data.endDate) : null;
    if (startBound) {
      // Allow ±14h around the calendar date so early-morning local sessions (e.g. 02:30 IST = 21:00Z prior day) pass.
      startBound.setUTCHours(0, 0, 0, 0);
      startBound.setTime(startBound.getTime() - 14 * 60 * 60 * 1000);
    }
    if (endBound) {
      endBound.setUTCHours(23, 59, 59, 999);
      endBound.setTime(endBound.getTime() + 14 * 60 * 60 * 1000);
    }

    for (let i = 0; i < data.showtimeSlots.length; i += 1) {
      const slot = data.showtimeSlots[i];
      const dt = slot.dateTime;
      const key = dt.toISOString();
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['showtimeSlots', i, 'dateTime'],
          message: 'Duplicate time slot on the same date and time',
        });
      }
      seen.add(key);

      if (slot.endsAt && slot.endsAt <= dt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['showtimeSlots', i, 'endsAt'],
          message: 'Session end time must be after start time',
        });
      }

      if (startBound && dt < startBound) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['showtimeSlots', i, 'dateTime'],
          message: 'Time slot is earlier than the event start date',
        });
      }
      if (endBound && dt > endBound) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['showtimeSlots', i, 'dateTime'],
          message: 'Time slot is later than the event end date',
        });
      }
    }
  }
}

export const showtimeInputSchema = z.object({
  dateTime: z.coerce.date(),
  endsAt: z.coerce.date().optional(),
  label: z.string().trim().min(1).max(60).optional(),
});

export type ShowtimeInput = z.infer<typeof showtimeInputSchema>;

export const createEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(1, 'Name is required').max(150),
    description: z.string().trim().max(1000).optional(),
    venue: z.string().trim().min(1, 'Venue is required').max(150),
    venueAddress: z.string().trim().min(1, 'Full address is required').max(300),
    googleMapsUrl: optionalGoogleMapsUrlSchema,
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
    showtimeSlots: z.array(showtimeInputSchema).min(1).max(MAX_SHOWTIME_SLOTS).optional(),
  })
  .superRefine(validateScheduleConstraints);

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(1000).optional(),
    venue: z.string().trim().min(1).max(150).optional(),
    venueAddress: z.string().trim().min(1, 'Full address is required').max(300).optional(),
    googleMapsUrl: optionalGoogleMapsUrlSchema,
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
    showtimeSlots: z.array(showtimeInputSchema).min(1).max(MAX_SHOWTIME_SLOTS).optional(),
  })
  .superRefine(validateScheduleConstraints)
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
