import { describe, expect, it } from 'vitest';
import {
  computeFinancialTotals,
  computePercentChange,
  escapeCsvCell,
  resolveDateWindow,
} from '../src/modules/admin/admin.service.js';
import {
  adminBookingsQuerySchema,
  adminReportExportSchema,
  dateRangeQuerySchema,
} from '../src/modules/admin/admin.schema.js';

describe('Admin analytics calculations', () => {
  it('excludes pending and failed payments from revenue and deducts refunds', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');
    const totals = computeFinancialTotals([
      { totalPrice: 100, refundAmount: null, tickets: 2, status: 'CONFIRMED', paymentStatus: 'SUCCESS', bookedAt: now },
      { totalPrice: 80, refundAmount: null, tickets: 2, status: 'CONFIRMED', paymentStatus: 'PENDING', bookedAt: now },
      { totalPrice: 50, refundAmount: null, tickets: 1, status: 'CANCELLED', paymentStatus: 'FAILED', bookedAt: now },
      { totalPrice: 120, refundAmount: 40, tickets: 3, status: 'CONFIRMED', paymentStatus: 'PARTIALLY_REFUNDED', bookedAt: now },
      { totalPrice: 60, refundAmount: 60, tickets: 1, status: 'CANCELLED', paymentStatus: 'REFUNDED', bookedAt: now },
    ]);

    expect(totals.totalBookings).toBe(5);
    expect(totals.confirmedBookings).toBe(3);
    expect(totals.cancelledBookings).toBe(2);
    expect(totals.ticketsSold).toBe(7); // 2 + 2 + 3 (confirmed only)
    expect(totals.grossBookingValue).toBe(410);
    expect(totals.confirmedRevenue).toBe(220); // 100 + 120 (SUCCESS + PARTIALLY_REFUNDED)
    expect(totals.paidBookings).toBe(2);
    expect(totals.refundTotal).toBe(100); // 40 + 60
    expect(totals.netRevenue).toBe(180); // (100 + 120 + 60) - (40 + 60)
    expect(totals.averageBookingValue).toBe(110); // 220 / 2
  });

  it('returns zeroed metrics cleanly for empty datasets', () => {
    const totals = computeFinancialTotals([]);
    expect(totals).toEqual({
      grossBookingValue: 0,
      confirmedRevenue: 0,
      refundTotal: 0,
      netRevenue: 0,
      totalBookings: 0,
      confirmedBookings: 0,
      cancelledBookings: 0,
      paidBookings: 0,
      ticketsSold: 0,
      averageBookingValue: 0,
    });
  });

  it('computes period percentage changes accurately', () => {
    expect(computePercentChange(150, 100)).toBe(50);
    expect(computePercentChange(50, 100)).toBe(-50);
    expect(computePercentChange(100, 0)).toBe(100);
    expect(computePercentChange(0, 0)).toBe(0);
    expect(computePercentChange(100, null)).toBeNull();
  });

  it('resolves date windows and validates inverted custom ranges', () => {
    const now = new Date('2026-12-20T15:00:00.000Z');
    const win30 = resolveDateWindow({ range: '30d' }, now);
    expect(win30.startDate).not.toBeNull();
    expect(win30.previousStart).not.toBeNull();
    expect(win30.granularity).toBe('daily');

    const bad = dateRangeQuerySchema.safeParse({
      range: 'custom',
      startDate: '2026-12-20',
      endDate: '2026-12-10',
    });
    expect(bad.success).toBe(false);

    const badBookings = adminBookingsQuerySchema.safeParse({
      startDate: '2026-12-20',
      endDate: '2026-12-01',
    });
    expect(badBookings.success).toBe(false);

    const goodExport = adminReportExportSchema.safeParse({
      type: 'transactions',
      range: '7d',
      paymentStatus: 'SUCCESS',
    });
    expect(goodExport.success).toBe(true);
  });

  it('neutralizes CSV formula injection and escapes quotes', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(escapeCsvCell('Hello "World"')).toBe('"Hello ""World"""');
    expect(escapeCsvCell(null)).toBe('""');
  });
});
