import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Crown,
  Gem,
  Images,
  MapPin,
  Minus,
  Plus,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { bookTicketsApi, fetchEventById } from '../api/events';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { useAuth } from '../context/AuthContext';
import {
  formatOnwardsPrice,
  formatShortEventDate,
  getCategoryVisual,
} from '../lib/eventVisuals';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tickets, setTickets] = useState(1);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => fetchEventById(id!),
    enabled: Boolean(id),
  });

  const bookMutation = useMutation({
    mutationFn: (count: number) => bookTicketsApi(id!, count),
    onSuccess: async (booking) => {
      setBookingSuccess(
        `Confirmed ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} ($${Number(booking.totalPrice).toFixed(2)}).`,
      );
      setTickets(1);
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">Event not found or could not be loaded.</p>
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/">Back to events</Link>
        </Button>
      </div>
    );
  }

  const visual = getCategoryVisual(event.category);
  const isPast = new Date(event.dateTime) <= new Date();
  const soldOut = event.seatsAvailable <= 0;
  const maxTickets = Math.max(1, event.seatsAvailable);
  const unitPrice = Number(event.ticketPrice);
  const totalPreview = Number.isFinite(unitPrice * tickets)
    ? (unitPrice * tickets).toFixed(2)
    : '0.00';

  const handleBookSubmit = (): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    setBookingSuccess(null);
    bookMutation.mutate(tickets);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Title & Date Header */}
      <div className="space-y-1.5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All events
        </Link>
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {event.name}
        </h1>
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
          {formatShortEventDate(event.dateTime)}
        </p>
      </div>

      {/* Unified Rounded Hero + 2x2 Collage (Reference Screenshot) */}
      <div className="grid gap-2 overflow-hidden rounded-2xl md:grid-cols-[1.45fr_1fr]">
        <div
          className={`flex min-h-[260px] flex-col justify-between bg-gradient-to-br ${visual.gradient} p-6 text-white sm:min-h-[340px]`}
        >
          <div className="flex items-center justify-between">
            <Badge className="border-0 bg-black/30 text-xs font-semibold text-white backdrop-blur">
              {event.category}
            </Badge>
            <span className="font-mono text-xs text-white/80">{event.eventCode}</span>
          </div>
          <div className="space-y-2">
            <p className={`text-xs font-semibold tracking-widest uppercase ${visual.accentText}`}>
              {visual.eyebrow}
            </p>
            <h2 className="font-display text-2xl font-bold sm:text-4xl">{event.name}</h2>
            <p className="text-sm text-white/85">{event.venue}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col justify-between bg-gradient-to-br from-slate-800 to-slate-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Venue</span>
            <p className="text-sm font-semibold leading-snug">{event.venue}</p>
          </div>
          <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-900 to-slate-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Seats Left</span>
            <p className="font-display text-2xl font-bold">
              {event.seatsAvailable}
              <span className="ml-1 text-xs font-normal text-white/70">/ {event.totalSeats}</span>
            </p>
          </div>
          <div className="flex flex-col justify-between bg-gradient-to-br from-zinc-800 to-zinc-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Pass Price</span>
            <p className="font-display text-2xl font-bold">${unitPrice.toFixed(2)}</p>
          </div>
          <div className="relative flex flex-col justify-between bg-gradient-to-br from-purple-900 to-slate-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Gallery</span>
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 shadow hover:bg-zinc-100"
            >
              <Images className="h-3.5 w-3.5" />
              Show all photos
            </button>
          </div>
        </div>
      </div>

      {/* Two-Column Body + Sticky Inline Booking Sidebar */}
      <div className="grid items-start gap-8 lg:grid-cols-[1.45fr_0.95fr]">
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-xl font-bold text-foreground">About</h2>
            <p className="leading-relaxed text-muted-foreground">
              {event.description ??
                `Experience ${event.name} live at ${event.venue}. Reserve your seats early to lock in current pricing and guarantee entry.`}
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-foreground">Highlights</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Crown className="h-4 w-4 text-amber-500" />
                  Why this event stands out
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {visual.highlights[0]}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Gem className="h-4 w-4 text-indigo-500" />
                  What you&apos;ll experience
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {visual.highlights[1]}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Inline Booking Card */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-display text-xl font-bold text-foreground">
                  {formatOnwardsPrice(event.ticketPrice)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isPast
                    ? 'Event has ended'
                    : soldOut
                      ? 'Sold out'
                      : `${event.seatsAvailable} seats available`}
                </p>
              </div>

              {!isPast && !soldOut && (
                <div className="flex items-center gap-2 rounded-full border border-border bg-muted/40 px-2 py-1">
                  <button
                    type="button"
                    aria-label="Decrease tickets"
                    disabled={tickets <= 1 || bookMutation.isPending}
                    onClick={() => setTickets((t) => Math.max(1, t - 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-background disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold">{tickets}</span>
                  <button
                    type="button"
                    aria-label="Increase tickets"
                    disabled={tickets >= maxTickets || bookMutation.isPending}
                    onClick={() => setTickets((t) => Math.min(maxTickets, t + 1))}
                    className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-background disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {!isPast && !soldOut && (
              <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm">
                <span className="text-muted-foreground">
                  Total ({tickets} ticket{tickets > 1 ? 's' : ''})
                </span>
                <span className="font-semibold text-foreground">${totalPreview}</span>
              </div>
            )}

            {bookMutation.error && (
              <div role="alert" className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
                {bookMutation.error instanceof ApiError
                  ? bookMutation.error.message
                  : 'Booking failed. Please try again.'}
              </div>
            )}

            {bookingSuccess && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-lg bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
              >
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {bookingSuccess}
                </span>
                <Link to="/bookings" className="underline underline-offset-2">
                  View
                </Link>
              </div>
            )}

            <Button
              size="lg"
              disabled={isPast || soldOut || bookMutation.isPending}
              onClick={handleBookSubmit}
              className="w-full rounded-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {isPast
                ? 'Event Ended'
                : soldOut
                  ? 'Sold Out'
                  : bookMutation.isPending
                    ? 'Booking...'
                    : user
                      ? 'Book tickets'
                      : 'Sign in to book'}
            </Button>
          </div>

          <div className="divide-y divide-border rounded-2xl border border-border bg-card shadow-xs">
            <div className="flex items-start gap-3 p-4">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold text-foreground">{event.venue}</p>
                <p className="text-xs text-muted-foreground">Code: {event.eventCode}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-4">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {formatShortEventDate(event.dateTime)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Free cancellation until event start time
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{event.name} — Event Preview</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div
              className={`rounded-xl bg-gradient-to-br ${visual.gradient} p-5 text-white sm:col-span-2`}
            >
              <p className="text-xs uppercase tracking-wider text-white/80">{event.category}</p>
              <p className="mt-1 font-display text-xl font-bold">{event.name}</p>
              <p className="mt-1 text-xs text-white/80">{event.venue}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <p className="text-xs text-muted-foreground">Schedule</p>
              <p className="mt-1 font-medium">{formatShortEventDate(event.dateTime)}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <p className="text-xs text-muted-foreground">Capacity</p>
              <p className="mt-1 font-medium">
                {event.seatsAvailable} of {event.totalSeats} seats available
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
