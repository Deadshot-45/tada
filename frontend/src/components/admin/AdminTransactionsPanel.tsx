import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AlertCircle, Search } from 'lucide-react';
import { fetchAdminTransactions, type PaymentStatus } from '../../api/admin';
import { useDebounce } from '../../hooks/useDebounce';
import { Input } from '../ui/input';
import { AdminPaginationFooter } from './AdminPaginationFooter';
import { BookingStatusBadge, PaymentStatusBadge } from './AdminStatusBadge';

export function AdminTransactionsPanel() {
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search.trim(), 250);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, paymentStatus, startDate, endDate]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'transactions', page, debouncedSearch, paymentStatus, startDate, endDate],
    queryFn: () =>
      fetchAdminTransactions({
        page,
        limit: 15,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(paymentStatus ? { paymentStatus } : {}),
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
      }),
  });

  const transactions = data?.transactions ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search TXN ID, booking ID, customer..."
            className="h-9 pl-8 text-xs"
          />
        </div>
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
          aria-label="Transaction start date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-9 w-36 text-xs"
        />
        <Input
          type="date"
          aria-label="Transaction end date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-9 w-36 text-xs"
        />
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Failed to load transactions.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-md bg-muted/40" />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No transactions match the current filters.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 font-medium">Transaction ID</th>
                <th className="px-3 py-2.5 font-medium">Customer</th>
                <th className="px-3 py-2.5 font-medium">Event</th>
                <th className="px-3 py-2.5 font-medium">Mode</th>
                <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th className="px-3 py-2.5 text-right font-medium">Refund</th>
                <th className="px-3 py-2.5 font-medium">Payment</th>
                <th className="px-3 py-2.5 font-medium">Booking</th>
                <th className="px-3 py-2.5 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {transactions.map((txn) => (
                <tr key={txn.bookingId} className="hover:bg-muted/20">
                  <td className="px-3 py-2.5 font-mono font-medium text-foreground">
                    {txn.transactionId}
                    <p className="text-[10px] font-normal text-muted-foreground">
                      {txn.bookingId.slice(-8).toUpperCase()}
                    </p>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-foreground">{txn.customer.name}</p>
                    <p className="text-[11px] text-muted-foreground">{txn.customer.email}</p>
                  </td>
                  <td className="px-3 py-2.5 text-foreground">{txn.event.name}</td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground">
                    {txn.paymentMode}
                    {txn.paymentDetails ? ` · ${txn.paymentDetails}` : ''}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                    ${txn.amount.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                    {txn.refundAmount > 0 ? `$${txn.refundAmount.toFixed(2)}` : '—'}
                  </td>
                  <td className="px-3 py-2.5">
                    <PaymentStatusBadge status={txn.paymentStatus} />
                  </td>
                  <td className="px-3 py-2.5">
                    <BookingStatusBadge status={txn.bookingStatus} />
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-muted-foreground">
                    {format(new Date(txn.timestamp), 'MMM d, yyyy · h:mm a')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && (
        <AdminPaginationFooter pagination={pagination} label="Records" onPageChange={setPage} />
      )}
    </div>
  );
}
