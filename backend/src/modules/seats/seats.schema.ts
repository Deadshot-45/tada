import { z } from 'zod';

export const holdSeatsSchema = z.object({
  seatIds: z
    .array(z.string().trim().min(1, 'Seat ID cannot be empty'))
    .min(1, 'At least one seat must be selected'),
});

export type HoldSeatsInput = z.infer<typeof holdSeatsSchema>;
