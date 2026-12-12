import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a positive integer' })
    .int('Tickets must be an integer')
    .positive('Tickets must be at least 1'),
  tierName: z.string().trim().min(1).max(60).optional(),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a positive integer' })
    .int('Seats must be an integer')
    .positive('Seats must be at least 1'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
