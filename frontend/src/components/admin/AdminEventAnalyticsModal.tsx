import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ExternalLink, MapPin } from 'lucide-react';
import { fetchEventAnalyticsDetail } from '../../api/admin';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { BookingStatusBadge, PaymentStatusBadge } from './AdminStatusBadge';

interface AdminEventAnalyticsModalProps {
  eventId: string | null;
  onClose: () => void;
  onViewBookings: (eventId: string) => void;
}

export function AdminEventAnalyticsModal({
  eventId,
  onClose,
  onViewBookings,
}: AdminEventAnalyticsModalProps) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'event-analytics', eventId],
    queryFn: () => fetchEventAnalyticsDetail(eventId!),
    enabled: Boolean(eventId),
  });

  return (
    <Dialog open={Boolean(eventId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[88vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{data?.event.name ?? 'Event Analytics'}</DialogTitle>
          <DialogDescription>
            {data ? `${data.event.eventCode} · ${data.event.category} · ${data.event.seatingMode}` : 'Loading event metrics...'}
          </DialogDescription>
        </DialogHeader>

        {isLoading && (
          <div className="space-y-4 py-4">
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            Failed to load analytics for this event.
          </p>
        )}

        {data && (
          <div className="space-y-6">
            {/* Venue & Actions */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4 text-xs">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
                  {data.event.venue}
                </p>
                <p className="text-muted-foreground">{data.event.venueAddress}</p>
                {data.event.googleMapsUrl && (
                  <a
                    href={data.event.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Open in Google Maps <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                  </a>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onViewBookings(data.event.id);
                }}
              >
                View Event Bookings
              </Button>
            </div>

            {/* Key Totals */}
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
              {[
                ['Net Revenue', `$${data.totals.netRevenue.toFixed(2)}`],
                ['Tickets Sold', `${data.totals.ticketsSold} / ${data.totals.totalCapacity}`],
                ['Occupancy', `${data.totals.occupancyPercent.toFixed(1)}%`],
                ['Bookings / Cancelled', `${data.totals.totalBookings} / ${data.totals.cancelledBookings}`],
              ].map(([label, value]) => (
                <div key={label} className="bg-background p-3">
                  <p className="text-[11px] text-muted-foreground">{label}</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {/* Showtimes Breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Showtime Analytics ({data.showtimes.length})
              </h3>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Session</th>
                      <th className="px-3 py-2 font-medium">Label</th>
                      <th className="px-3 py-2 text-right font-medium">Capacity</th>
                      <th className="px-3 py-2 text-right font-medium">Available</th>
                      <th className="px-3 py-2 text-right font-medium">Sold</th>
                      <th className="px-3 py-2 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono tabular-nums">
                    {data.showtimes.map((st) => (
                      <tr key={st.id}>
                        <td className="px-3 py-2 font-sans text-foreground">
                          {format(new Date(st.dateTime), 'MMM d, yyyy · h:mm a')}
                        </td>
                        <td className="px-3 py-2 font-sans text-muted-foreground">
                          {st.label ?? 'Standard'}
                        </td>
                        <td className="px-3 py-2 text-right">{st.totalSeats}</td>
                        <td className="px-3 py-2 text-right">{st.availableSeats}</td>
                        <td className="px-3 py-2 text-right">{st.ticketsSold}</td>
                        <td className="px-3 py-2 text-right font-semibold">${st.revenue.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tier Sales Breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Sales by Ticket Tier
              </h3>
              {data.byTier.length === 0 ? (
                <p className="text-xs text-muted-foreground">No tier sales recorded yet.</p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {data.byTier.map((tier) => (
                    <div key={tier.name} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="font-medium text-foreground">{tier.name}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {tier.ticketsSold} tix · {tier.bookings} bookings ·{' '}
                        <strong className="text-foreground">${tier.revenue.toFixed(2)}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Event Bookings */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Recent Bookings
              </h3>
              {data.recentBookings.length === 0 ? (
                <p className="text-xs text-muted-foreground">No bookings for this event yet.</p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {data.recentBookings.map((b) => (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div>
                        <span className="font-medium text-foreground">{b.customerName}</span>{' '}
                        <span className="font-mono text-muted-foreground">#{b.reference}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <BookingStatusBadge status={b.status} />
                        <PaymentStatusBadge status={b.paymentStatus} />
                        <span className="font-mono font-semibold tabular-nums">
                          ${b.totalPrice.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
