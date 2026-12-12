import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { cancelBookingApi, fetchMyBookings } from '../api/bookings';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';

export function MyBookingsPage() {
  const queryClient = useQueryClient();

  const { data: bookings = [], isLoading, error } = useQuery({
    queryKey: ['bookings'],
    queryFn: fetchMyBookings,
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => cancelBookingApi(bookingId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">My Bookings</h1>
        <p className="text-sm text-muted-foreground">
          View your ticket receipts and manage cancellations.
        </p>
      </div>

      {cancelMutation.error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {cancelMutation.error instanceof ApiError
            ? cancelMutation.error.message
            : 'Unable to cancel booking.'}
        </div>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading bookings...</p>}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          Failed to load bookings.
        </div>
      )}

      {!isLoading && !error && bookings.length === 0 && (
        <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
          You have not booked any tickets yet.
        </Card>
      )}

      <div className="space-y-3">
        {bookings.map((booking) => {
          const isCancelled = booking.status === 'CANCELLED';
          const isPast = new Date(booking.event.dateTime) <= new Date();

          return (
            <Card
              key={booking.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5 shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    {booking.event.name}
                  </h2>
                  <Badge variant={isCancelled ? 'outline' : 'secondary'}>
                    {booking.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {booking.event.venue} · {new Date(booking.event.dateTime).toLocaleString()}
                </p>
                {booking.bookedSeats && booking.bookedSeats.length > 0 && (
                  <p className="text-xs font-medium text-muted-foreground">
                    Seats:{' '}
                    {booking.bookedSeats
                      .map((bs) =>
                        bs.seat ? `${bs.seat.rowLabel}${bs.seat.seatNumber}` : bs.seatId,
                      )
                      .join(', ')}
                  </p>
                )}
                <p className="text-xs text-muted-foreground tabular-nums">
                  Booked: {new Date(booking.bookedAt ?? booking.createdAt).toLocaleString()}
                </p>
                <p className="text-sm text-foreground">
                  {booking.bookedSeats?.length || booking.tickets} ticket
                  {(booking.bookedSeats?.length || booking.tickets) > 1 ? 's' : ''} · Total paid:{' '}
                  <span className="font-semibold tabular-nums">
                    ${Number(booking.totalPrice).toFixed(2)}
                  </span>
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={isCancelled || isPast || cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(booking.id)}
                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                {isCancelled ? 'Cancelled' : isPast ? 'Event Ended' : 'Cancel Booking'}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
