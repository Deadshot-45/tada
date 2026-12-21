import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ExternalLink } from 'lucide-react';
import { fetchAdminBookingDetail } from '../../api/admin';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { BookingStatusBadge, PaymentStatusBadge } from './AdminStatusBadge';

interface AdminBookingDetailModalProps {
  bookingId: string | null;
  onClose: () => void;
}

export function AdminBookingDetailModal({
  bookingId,
  onClose,
}: AdminBookingDetailModalProps) {
  const { data: detail, isLoading } = useQuery({
    queryKey: ['admin', 'booking-detail', bookingId],
    queryFn: () => fetchAdminBookingDetail(bookingId!),
    enabled: Boolean(bookingId),
  });

  return (
    <Dialog open={Boolean(bookingId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Booking Details {detail ? `#${detail.reference}` : ''}</DialogTitle>
          <DialogDescription className="font-mono text-xs">{detail?.id}</DialogDescription>
        </DialogHeader>

        {isLoading && <div className="h-40 animate-pulse rounded-lg bg-muted" />}

        {detail && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <BookingStatusBadge status={detail.bookingStatus} />
              <PaymentStatusBadge status={detail.paymentStatus} />
              <span className="font-mono text-muted-foreground">
                Booked {format(new Date(detail.bookedAt), 'MMM d, yyyy · h:mm a')}
              </span>
              {detail.cancelledAt && (
                <span className="font-mono text-muted-foreground">
                  · Cancelled {format(new Date(detail.cancelledAt), 'MMM d, yyyy · h:mm a')}
                </span>
              )}
            </div>

            <div className="grid gap-4 border-y border-border py-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase">Customer</p>
                <p className="font-medium text-foreground">{detail.customer.name}</p>
                <p className="text-muted-foreground">{detail.customer.email}</p>
                <p className="font-mono text-[10px] text-muted-foreground">{detail.customer.id}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                  Event &amp; Venue
                </p>
                <p className="font-medium text-foreground">
                  {detail.event.name} ({detail.event.eventCode})
                </p>
                <p className="text-muted-foreground">
                  {detail.event.venue} — {detail.event.venueAddress}
                </p>
                {detail.event.googleMapsUrl && (
                  <a
                    href={detail.event.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    Google Maps <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                  </a>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                  Tickets &amp; Seats
                </p>
                <p>
                  {detail.tier?.name ?? 'General'} · {detail.tickets} ticket(s)
                </p>
                <p className="font-mono text-muted-foreground">
                  Showtime: {format(new Date(detail.showtime.dateTime), 'MMM d, yyyy · h:mm a')}
                  {detail.showtime.label ? ` (${detail.showtime.label})` : ''}
                </p>
                {detail.seats.length > 0 && (
                  <p className="font-mono text-foreground">
                    Seats: {detail.seats.map((s) => `${s.label} ($${s.price.toFixed(2)})`).join(', ')}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                  Transaction
                </p>
                <p className="font-mono text-foreground">
                  TXN: {detail.transaction.transactionId ?? 'N/A'}
                </p>
                <p>Mode: {detail.transaction.paymentMode ?? 'N/A'}</p>
                {detail.transaction.paymentDetails && (
                  <p className="text-muted-foreground">{detail.transaction.paymentDetails}</p>
                )}
                <p className="font-mono font-semibold text-foreground">
                  Amount: ${detail.totalAmount.toFixed(2)}
                </p>
                {detail.refundAmount !== null && detail.refundAmount > 0 && (
                  <p className="font-mono text-sky-600 dark:text-sky-400">
                    Refunded: ${detail.refundAmount.toFixed(2)}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
