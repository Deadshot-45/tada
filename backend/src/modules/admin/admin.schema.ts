import { z } from 'zod';

export const DATE_RANGE_PRESETS = [
  'today',
  '7d',
  '30d',
  '90d',
  'year',
  'all',
  'custom',
] as const;

export const REVENUE_GRANULARITIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;

export const BOOKING_STATUS_VALUES = ['CONFIRMED', 'CANCELLED'] as const;
export const PAYMENT_STATUS_VALUES = [
  'PENDING',
  'SUCCESS',
  'FAILED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
] as const;

export const REPORT_TYPES = [
  'bookings',
  'transactions',
  'events',
  'venues',
  'revenue',
] as const;

export const dateRangeQuerySchema = z
  .object({
    range: z.enum(DATE_RANGE_PRESETS).optional().default('30d'),
    granularity: z.enum(REVENUE_GRANULARITIES).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'endDate cannot be earlier than startDate',
      });
    }
  });

export const adminBookingsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(15),
    bookingId: z.string().trim().max(100).optional(),
    search: z.string().trim().max(150).optional(),
    eventId: z.string().trim().max(100).optional(),
    venue: z.string().trim().max(150).optional(),
    showtimeId: z.string().trim().max(100).optional(),
    tierId: z.string().trim().max(100).optional(),
    transactionId: z.string().trim().max(100).optional(),
    status: z.enum(BOOKING_STATUS_VALUES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'endDate cannot be earlier than startDate',
      });
    }
  });

export const adminTransactionsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(15),
    search: z.string().trim().max(150).optional(),
    eventId: z.string().trim().max(100).optional(),
    paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'endDate cannot be earlier than startDate',
      });
    }
  });

export const adminReportExportSchema = z
  .object({
    type: z.enum(REPORT_TYPES),
    range: z.enum(DATE_RANGE_PRESETS).optional().default('all'),
    granularity: z.enum(REVENUE_GRANULARITIES).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    search: z.string().trim().max(150).optional(),
    eventId: z.string().trim().max(100).optional(),
    venue: z.string().trim().max(150).optional(),
    status: z.enum(BOOKING_STATUS_VALUES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'endDate cannot be earlier than startDate',
      });
    }
  });

export const adminListPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
  search: z.string().trim().max(150).optional(),
});

export type DateRangePreset = (typeof DATE_RANGE_PRESETS)[number];
export type RevenueGranularity = (typeof REVENUE_GRANULARITIES)[number];
export type DateRangeQueryInput = z.infer<typeof dateRangeQuerySchema>;
export type AdminBookingsQueryInput = z.infer<typeof adminBookingsQuerySchema>;
export type AdminTransactionsQueryInput = z.infer<typeof adminTransactionsQuerySchema>;
export type AdminReportExportInput = z.infer<typeof adminReportExportSchema>;
export type AdminListPaginationInput = z.infer<typeof adminListPaginationSchema>;
