import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AlertCircle, Search } from 'lucide-react';
import { fetchAdminBookings, type PaymentStatus } from '../../api/admin';
import { useDebounce } from '../../hooks/useDebounce';
import type { BookingStatus } from '../../types/api';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { AdminBookingDetailModal } from './AdminBookingDetailModal';
import { AdminPaginationFooter } from './AdminPaginationFooter';
import { BookingStatusBadge, PaymentStatusBadge } from './AdminStatusBadge';

interface AdminBookingsPanelProps {
  initialEventId?: string;
}

export function AdminBookingsPanel({ initialEventId }: AdminBookingsPanelProps) {
  const [search, setSearch] = useState('');
  const [eventId, setEventId] = useState(initialEventId ?? '');
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search.trim(), 250);

  useEffect(() => {
    if (initialEventId !== undefined) setEventId(initialEventId);
  }, [initialEventId]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, eventId, status, paymentStatus, startDate, endDate]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'bookings', page, debouncedSearch, eventId, status, paymentStatus, startDate, endDate],
    queryFn: () =>
      fetchAdminBookings({
        page,
        limit: 15,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(eventId ? { eventId } : {}),
        ...(status ? { status } : {}),
        ...(paymentStatus ? { paymentStatus } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      }),
  });

  const bookings = data?.bookings ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, customer, email, TXN..."
            className="h-9 pl-8 text-xs"
          />
        </div>
        <select
          aria-label="Filter by booking status"
          value={status}
          onChange={(e) => setStatus(e.target.value as BookingStatus | '')}
          className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="">All Booking Status</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          aria-label="Filter by payment status"
          value={paymentStatus}
          onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus | '')}
          className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="">All Payment Status</option>
          <option value="SUCCESS">Success</option>
          <option value="PENDING">Pending</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
          <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
        </select>
        <Input
          type="date"
          aria-label="Start date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-9 w-36 text-xs"
        />
        <Input
          type="date"
          aria-label="End date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-9 w-36 text-xs"
        />
        {eventId && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEventId('')}>
            Clear Event Filter
          </Button>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Failed to load bookings.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-md bg-muted/40" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No bookings match the current filters.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 font-medium">Ref</th>
                <th className="px-3 py-2.5 font-medium">Customer</th>
                <th className="px-3 py-2.5 font-medium">Event / Venue</th>
                <th className="px-3 py-2.5 font-medium">Showtime</th>
                <th className="px-3 py-2.5 font-medium">Tier / Seats</th>
                <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th className="px-3 py-2.5 font-medium">Booking</th>
                <th className="px-3 py-2.5 font-medium">Payment</th>
                <th className="px-3 py-2.5 font-medium">TXN / Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {bookings.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className="cursor-pointer transition-colors hover:bg-muted/30"
                >
                  <td className="px-3 py-2.5 font-mono font-medium text-foreground">
                    #{b.reference}
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-foreground">{b.customer.name}</p>
                    <p className="text-[11px] text-muted-foreground">{b.customer.email}</p>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-foreground">{b.event.name}</p>
                    <p className="text-[11px] text-muted-foreground">{b.event.venue}</p>
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-muted-foreground">
                    {format(new Date(b.showtime.dateTime), 'MMM d · h:mm a')}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {b.tier?.name ?? 'General'} · {b.tickets}
                    {b.seats.length > 0 ? ` (${b.seats.slice(0, 3).join(', ')}${b.seats.length > 3 ? '...' : ''})` : ''}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                    ${b.totalAmount.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5">
                    <BookingStatusBadge status={b.bookingStatus} />
                  </td>
                  <td className="px-3 py-2.5">
                    <PaymentStatusBadge status={b.paymentStatus} />
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">
                    <p>{b.transactionId ?? 'N/A'}</p>
                    <p>{b.paymentMode ?? ''}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && (
        <AdminPaginationFooter pagination={pagination} label="Bookings" onPageChange={setPage} />
      )}

      <AdminBookingDetailModal bookingId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}
