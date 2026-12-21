import type { PaymentStatus } from '../../api/admin';
import type { BookingStatus } from '../../types/api';

const BOOKING_STYLES: Record<BookingStatus, string> = {
  CONFIRMED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  CANCELLED: 'border-border bg-muted text-muted-foreground',
};

const PAYMENT_STYLES: Record<PaymentStatus, string> = {
  SUCCESS: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  PENDING: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  FAILED: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  REFUNDED: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  PARTIALLY_REFUNDED: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide uppercase ${BOOKING_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide uppercase ${PAYMENT_STYLES[status]}`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}
