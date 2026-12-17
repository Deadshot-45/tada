import { z } from 'zod';

const paymentFields = {
  paymentMode: z.string().trim().min(1).max(40).optional(),
  paymentDetails: z.string().trim().min(1).max(120).optional(),
};

export const bookSeatMapSchema = z.object({
  showtimeId: z.string().trim().min(1, 'showtimeId is required'),
  seatIds: z
    .array(z.string().trim().min(1, 'Seat ID cannot be empty'))
    .min(1, 'At least one seat must be selected'),
  ...paymentFields,
});

export const bookTierOnlySchema = z.object({
  showtimeId: z.string().trim().min(1, 'showtimeId is required'),
  tierId: z.string().trim().min(1, 'tierId is required'),
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a positive integer' })
    .int('Tickets must be an integer')
    .positive('Tickets must be at least 1'),
  ...paymentFields,
});

export const bookTicketsSchema = z.union([bookSeatMapSchema, bookTierOnlySchema]);

export const addSeatsSchema = z.object({
  showtimeId: z.string().trim().min(1, 'showtimeId is required'),
  tierId: z.string().trim().min(1).optional(),
  seats: z
    .number({ invalid_type_error: 'Seats must be a positive integer' })
    .int('Seats must be an integer')
    .positive('Seats must be at least 1'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
