import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { cancelBookingApi, fetchMyBookings } from '../api/bookings';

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
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <p className="text-sm text-slate-600">View your ticket receipts and manage cancellations.</p>
      </div>

      {cancelMutation.error && (
        <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {cancelMutation.error instanceof ApiError
            ? cancelMutation.error.message
            : 'Unable to cancel booking.'}
        </div>
      )}

      {isLoading && <p className="text-sm text-slate-600">Loading bookings...</p>}
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Failed to load bookings.
        </div>
      )}

      {!isLoading && !error && bookings.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          You have not booked any tickets yet.
        </div>
      )}

      <div className="space-y-3">
        {bookings.map((booking) => {
          const isCancelled = booking.status === 'CANCELLED';
          const isPast = new Date(booking.event.dateTime) <= new Date();

          return (
            <div
              key={booking.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">{booking.event.name}</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      isCancelled
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>
                <p className="text-sm text-slate-600">
                  {booking.event.venue} · {new Date(booking.event.dateTime).toLocaleString()}
                </p>
                <p className="text-sm text-slate-700">
                  {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''} · Total paid:{' '}
                  <span className="font-semibold">${Number(booking.totalPrice).toFixed(2)}</span>
                </p>
              </div>

              <button
                type="button"
                disabled={isCancelled || isPast || cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(booking.id)}
                className="rounded-lg border border-red-300 px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                {isCancelled ? 'Cancelled' : isPast ? 'Event Ended' : 'Cancel Booking'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
