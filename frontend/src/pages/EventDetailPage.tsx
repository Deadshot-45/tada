import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Crown, Gem, MapPin, Ticket } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchEventById } from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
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
  const [modalOpen, setModalOpen] = useState(false);

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => fetchEventById(id!),
    enabled: Boolean(id),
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

  const handleBookClick = (): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    setModalOpen(true);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="space-y-2">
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

      {/* Hero Collage (Reference Image 4) */}
      <div className="grid gap-3 md:grid-cols-[1.5fr_1fr]">
        <div
          className={`flex min-h-[260px] flex-col justify-between rounded-2xl bg-gradient-to-br ${visual.gradient} p-6 text-white shadow-md sm:min-h-[320px]`}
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
            <h2 className="font-display text-2xl font-bold sm:text-3xl">{event.name}</h2>
            <p className="text-sm text-white/85">{event.venue}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4">
            <span className="text-xs font-medium text-muted-foreground">Availability</span>
            <div>
              <p className="font-display text-2xl font-bold text-foreground">
                {event.seatsAvailable}
              </p>
              <p className="text-xs text-muted-foreground">of {event.totalSeats} seats left</p>
            </div>
          </div>
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4">
            <span className="text-xs font-medium text-muted-foreground">Ticket Price</span>
            <div>
              <p className="font-display text-2xl font-bold text-foreground">
                ${Number(event.ticketPrice).toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground">per pass</p>
            </div>
          </div>
          <div className="col-span-2 flex items-center justify-between rounded-2xl border border-border bg-muted/40 p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Instant Confirmation</p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                Atomic seat reservation & price-locked receipt
              </p>
            </div>
            <Ticket className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          </div>
        </div>
      </div>

      {/* Two-Column Body + Sticky Right Sidebar (Reference Image 4 & 5) */}
      <div className="grid items-start gap-8 lg:grid-cols-[1.45fr_0.9fr]">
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

        {/* Sticky Booking & Venue Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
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
            <Button
              size="lg"
              disabled={isPast || soldOut}
              onClick={handleBookClick}
              className="rounded-full bg-zinc-900 px-6 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {isPast ? 'Ended' : soldOut ? 'Sold out' : 'Book tickets'}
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

      {modalOpen && <BookingModal event={event} onClose={() => setModalOpen(false)} />}
    </div>
  );
}
