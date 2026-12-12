import { z } from 'zod';

const optionalImageUrl = z
  .string()
  .trim()
  .max(2_000_000, 'Image payload is too large')
  .transform((val) => (val === '' ? undefined : val))
  .optional();

const imageItemSchema = z.object({
  url: z.string().trim().min(1, 'Image URL is required').max(2_000_000),
  isCover: z.boolean().optional(),
});

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Name is required').max(150),
  description: z.string().trim().max(1000).optional(),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.string().trim().min(1, 'Category is required').max(60),
  imageUrl: optionalImageUrl,
  images: z.array(imageItemSchema).optional(),
  dateTime: z.coerce.date(),
  ticketPrice: z.coerce.number().nonnegative('Ticket price must be non-negative'),
  totalSeats: z.coerce.number().int('Total seats must be an integer').positive('Total seats must be positive'),
});

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(1000).optional(),
    venue: z.string().trim().min(1).max(150).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    imageUrl: optionalImageUrl,
    images: z.array(imageItemSchema).optional(),
    dateTime: z.coerce.date().optional(),
    ticketPrice: z.coerce.number().nonnegative().optional(),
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
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
