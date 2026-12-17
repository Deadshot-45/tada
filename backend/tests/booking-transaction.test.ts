import { describe, expect, it } from 'vitest';
import { bookTicketsSchema } from '../src/modules/bookings/bookings.schema.js';
import {
  buildBookingTransactionData,
  generateTransactionId,
} from '../src/modules/bookings/bookings.service.js';

describe('Booking transaction details', () => {
  it('generates a formatted unique transaction ID', () => {
    const a = generateTransactionId();
    const b = generateTransactionId();
    expect(a).toMatch(/^TXN-[A-Z0-9]+-[A-F0-9]{6}$/);
    expect(b).toMatch(/^TXN-[A-Z0-9]+-[A-F0-9]{6}$/);
    expect(a).not.toBe(b);
  });

  it('builds transaction metadata with defaults and trimmed values', () => {
    const now = new Date('2026-12-17T14:00:00.000Z');
    const custom = buildBookingTransactionData(
      { paymentMode: '  UPI ', paymentDetails: ' user@okaxis ' },
      now,
    );
    expect(custom.transactionId).toMatch(/^TXN-/);
    expect(custom.paymentMode).toBe('UPI');
    expect(custom.paymentDetails).toBe('user@okaxis');
    expect(custom.transactionAt).toBe(now);

    const fallback = buildBookingTransactionData({}, now);
    expect(fallback.paymentMode).toBe('CARD');
    expect(fallback.paymentDetails).toBeNull();
    expect(fallback.transactionAt).toBe(now);
  });

  it('validates optional paymentMode and paymentDetails in bookTicketsSchema', () => {
    const seatMapBooking = bookTicketsSchema.parse({
      showtimeId: 'show_1',
      seatIds: ['seat_1'],
      paymentMode: 'CARD',
      paymentDetails: 'Visa •••• 4242',
    });
    expect(seatMapBooking.paymentMode).toBe('CARD');
    expect(seatMapBooking.paymentDetails).toBe('Visa •••• 4242');

    const tierBooking = bookTicketsSchema.parse({
      showtimeId: 'show_1',
      tierId: 'tier_1',
      tickets: 2,
    });
    expect(tierBooking.paymentMode).toBeUndefined();
  });
});
