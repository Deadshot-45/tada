import { z } from 'zod';

export const bookTicketsSchema = z.object({
  seatIds: z
    .array(z.string().trim().min(1, 'Seat ID cannot be empty'))
    .min(1, 'At least one seat must be selected'),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a positive integer' })
    .int('Seats must be an integer')
    .positive('Seats must be at least 1'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
