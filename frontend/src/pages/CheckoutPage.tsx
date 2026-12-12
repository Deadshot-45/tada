import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Calendar, CheckCircle2, Clock, MapPin, PartyPopper, Ticket } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { bookTicketsApi, fetchEventById } from '../api/events';
import { ImageWithTicketLoader } from '../components/ImageWithTicketLoader';
import { Button } from '../components/ui/button';
import { useAuth } from '../context/AuthContext';
import { getCategoryVisual, type ShowtimeSlot } from '../lib/eventVisuals';

export interface CheckoutLocationState {
  showtimeId?: string;
  selectedSeats: string[];
  selectedSeatLabels?: string[];
  holdExpiresAt?: string | null;
  selectedTierName: string | null;
  selectedLanguage: string;
  selectedShowtime: ShowtimeSlot | null;
  selectedDateLabel: string;
  unitPrice: number;
  totalPreview: string;
}

const CONFETTI_PARTICLES: ReadonlyArray<{
  tx: string;
  ty: string;
  rot: string;
  color: string;
  delay: string;
}> = [
  { tx: '-95px', ty: '-68px', rot: '-45deg', color: 'bg-emerald-500', delay: '0ms' },
  { tx: '-60px', ty: '-95px', rot: '35deg', color: 'bg-amber-400', delay: '40ms' },
  { tx: '0px', ty: '-105px', rot: '15deg', color: 'bg-orange-500', delay: '20ms' },
  { tx: '62px', ty: '-92px', rot: '-30deg', color: 'bg-indigo-500', delay: '50ms' },
  { tx: '98px', ty: '-64px', rot: '60deg', color: 'bg-pink-500', delay: '30ms' },
  { tx: '-115px', ty: '-12px', rot: '-75deg', color: 'bg-sky-400', delay: '60ms' },
  { tx: '115px', ty: '-14px', rot: '80deg', color: 'bg-emerald-400', delay: '45ms' },
  { tx: '-88px', ty: '48px', rot: '40deg', color: 'bg-yellow-400', delay: '70ms' },
  { tx: '88px', ty: '50px', rot: '-50deg', color: 'bg-violet-500', delay: '55ms' },
  { tx: '-40px', ty: '68px', rot: '25deg', color: 'bg-rose-400', delay: '80ms' },
  { tx: '42px', ty: '66px', rot: '-35deg', color: 'bg-teal-400', delay: '65ms' },
  { tx: '-18px', ty: '-72px', rot: '70deg', color: 'bg-lime-400', delay: '90ms' },
];

export function CheckoutPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const checkoutState = location.state as CheckoutLocationState | null;
  const [confirmedTotal, setConfirmedTotal] = useState<string | null>(null);

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => fetchEventById(id!),
    enabled: Boolean(id),
  });

  const bookMutation = useMutation({
    mutationFn: ({ showtimeId, seatIds }: { showtimeId: string; seatIds: string[] }) =>
      bookTicketsApi(id!, showtimeId, seatIds),
    onSuccess: async (booking) => {
      setConfirmedTotal(Number(booking.totalPrice).toFixed(2));
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['events', 'seats', id] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  const [secondsLeft, setSecondsLeft] = useState<number | null>(() => {
    if (!checkoutState?.holdExpiresAt) return null;
    return Math.max(0, Math.floor((new Date(checkoutState.holdExpiresAt).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!checkoutState?.holdExpiresAt || confirmedTotal) return;
    const timer = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(checkoutState.holdExpiresAt!).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    }, 1000);
    return () => clearInterval(timer);
  }, [checkoutState?.holdExpiresAt, confirmedTotal]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">Event not found.</p>
        <Button asChild variant="outline" className="mt-4 rounded-full">
          <Link to="/">Back to events</Link>
        </Button>
      </div>
    );
  }

  if (!checkoutState || checkoutState.selectedSeats.length === 0) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          No seats selected for checkout. Please choose your showtime and seats first.
        </p>
        <Button asChild className="rounded-full">
          <Link to={`/events/${event.id}/book`}>Select Seats</Link>
        </Button>
      </div>
    );
  }

  const {
    showtimeId,
    selectedSeats,
    selectedSeatLabels,
    selectedTierName,
    selectedLanguage,
    selectedShowtime,
    selectedDateLabel,
    unitPrice,
    totalPreview,
  } = checkoutState;
  const seatDisplay = (selectedSeatLabels && selectedSeatLabels.length > 0 ? selectedSeatLabels : selectedSeats).join(', ');
  const ticketCount = selectedSeats.length;
  const visual = getCategoryVisual(event.category);

  const handleConfirmPay = (): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    const targetShowtimeId = showtimeId ?? event.showtimeSlots?.[0]?.id ?? '';
    bookMutation.mutate({ showtimeId: targetShowtimeId, seatIds: selectedSeats });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-14">
      <div className="flex items-center gap-3">
        <Link
          to={`/events/${event.id}/book`}
          aria-label="Back to seat selection"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Checkout</h1>
          <p className="text-xs text-muted-foreground">
            Review your selected seats and complete your booking
          </p>
        </div>
      </div>

      {confirmedTotal ? (
        <div
          role="status"
          className="animate-celebrate-pop relative overflow-hidden rounded-2xl border border-emerald-500/35 bg-gradient-to-b from-emerald-500/15 via-emerald-500/5 to-card p-8 text-center text-emerald-900 shadow-lg dark:text-emerald-100"
        >
          <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center">
            <span
              aria-hidden="true"
              className="animate-celebrate-ring absolute inset-0 rounded-full border-2 border-emerald-500/60"
            />
            {CONFETTI_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                style={
                  {
                    '--tx': p.tx,
                    '--ty': p.ty,
                    '--rot': p.rot,
                    animationDelay: p.delay,
                  } as React.CSSProperties
                }
                className={`animate-confetti-burst pointer-events-none absolute h-2.5 w-1.5 rounded-xs ${p.color}`}
              />
            ))}
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md">
              <CheckCircle2 className="h-8 w-8" />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <PartyPopper className="h-3.5 w-3.5" />
            Woohoo! Tickets Locked In
          </div>

          <h2 className="mt-3 font-display text-2xl font-bold text-foreground">
            Booking Confirmed!
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Booked <strong className="text-foreground">{ticketCount}</strong> seat
            {ticketCount > 1 ? 's' : ''} (<strong className="text-foreground">{seatDisplay}</strong>) for{' '}
            <strong className="text-foreground">{event.name}</strong> · Total paid:{' '}
            <strong className="text-foreground">${confirmedTotal}</strong>.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild className="rounded-full px-6">
              <Link to="/bookings">View My Bookings</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full px-6">
              <Link to="/events">Browse More Events</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
          <div className="flex items-start gap-4 border-b border-border pb-5">
            <div
              className={`relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br ${visual.gradient}`}
            >
              <ImageWithTicketLoader
                src={event.imageUrl}
                alt={event.name}
                className="h-20 w-14 rounded-lg object-cover"
              />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-foreground">{event.name}</h2>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" />
                {event.venue}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                {selectedDateLabel}
                {selectedShowtime ? ` · ${selectedShowtime.time} (${selectedShowtime.format})` : ''}
                {selectedLanguage ? ` · ${selectedLanguage}` : ''}
              </p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Ticket className="h-4 w-4" />
                Selected Seats ({ticketCount})
              </span>
              <span className="font-semibold text-foreground">{seatDisplay}</span>
            </div>

            {secondsLeft !== null && (
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  Seat Hold Timer
                </span>
                <span className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {secondsLeft > 0
                    ? `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')} remaining`
                    : 'Hold expired'}
                </span>
              </div>
            )}

            {selectedTierName && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Seat Tier</span>
                <span className="font-medium text-foreground">{selectedTierName}</span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Price per ticket</span>
              <span className="tabular-nums text-foreground">${unitPrice.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-3 text-base font-bold">
              <span>Total Payable</span>
              <span className="tabular-nums">${totalPreview}</span>
            </div>
          </div>

          {bookMutation.error && (
            <div
              role="alert"
              className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive"
            >
              {bookMutation.error instanceof ApiError
                ? bookMutation.error.message
                : 'Booking failed. Please try again.'}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <Button asChild variant="outline" className="rounded-full">
              <Link to={`/events/${event.id}/book`}>Change Seats</Link>
            </Button>
            <Button
              size="lg"
              disabled={bookMutation.isPending}
              onClick={handleConfirmPay}
              className="rounded-full bg-zinc-900 px-6 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {bookMutation.isPending ? 'Confirming...' : `Confirm & Pay ($${totalPreview})`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
