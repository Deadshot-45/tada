import { z } from 'zod';

export const getSeatsQuerySchema = z.object({
  showtimeId: z.string().trim().min(1, 'showtimeId is required'),
});

export const holdSeatsSchema = z.object({
  showtimeId: z.string().trim().min(1, 'showtimeId is required'),
  seatIds: z
    .array(z.string().trim().min(1, 'Seat ID cannot be empty'))
    .min(1, 'At least one seat must be selected'),
});

export type GetSeatsQueryInput = z.infer<typeof getSeatsQuerySchema>;
export type HoldSeatsInput = z.infer<typeof holdSeatsSchema>;
