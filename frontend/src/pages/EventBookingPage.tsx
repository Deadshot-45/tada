import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, MapPin, SlidersHorizontal } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { bookTicketsApi, fetchEventById } from '../api/events';
import { TheaterSeatMap } from '../components/TheaterSeatMap';
import { Button } from '../components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { useAuth } from '../context/AuthContext';
import {
  getCategoryVisual,
  getEventLanguages,
  getEventShowtimes,
  isMovieEvent,
  type ShowtimeSlot,
} from '../lib/eventVisuals';

export function EventBookingPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => fetchEventById(id!),
    enabled: Boolean(id),
  });

  const languages = useMemo(
    () => (event ? getEventLanguages(event.category) : ['English']),
    [event],
  );

  const initialLang = searchParams.get('lang');
  const selectedLanguage =
    initialLang && languages.includes(initialLang) ? initialLang : languages[0];

  const [selectedDayOffset, setSelectedDayOffset] = useState(0);
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [periodFilter, setPeriodFilter] = useState<string>('ALL');
  const [selectedShowtime, setSelectedShowtime] = useState<ShowtimeSlot | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  const bookMutation = useMutation({
    mutationFn: (count: number) => bookTicketsApi(id!, count),
    onSuccess: async (booking) => {
      setBookingSuccess(
        `Booked ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} (${selectedLanguage}${selectedShowtime ? ` · ${selectedShowtime.time}` : ''}) for $${Number(booking.totalPrice).toFixed(2)}.`,
      );
      setSelectedShowtime(null);
      setSelectedSeats([]);
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-20 animate-pulse rounded-2xl bg-muted" />
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">Event not found.</p>
        <Button asChild variant="outline" className="mt-4 rounded-full">
          <Link to="/">Back to events</Link>
        </Button>
      </div>
    );
  }

  const isScreenShow = isMovieEvent(event.category);
  if (!isScreenShow) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Showtime and theater seat selection is available for movie and indoor theater shows only.
        </p>
        <Button asChild variant="outline" className="rounded-full">
          <Link to={`/events/${event.id}`}>Back to event details</Link>
        </Button>
      </div>
    );
  }

  const visual = getCategoryVisual(event.category);
  const allShowtimes = getEventShowtimes(event.category);
  const filteredShowtimes = allShowtimes.filter((slot) => {
    if (formatFilter !== 'ALL' && slot.format !== formatFilter) return false;
    if (periodFilter !== 'ALL' && slot.period !== periodFilter) return false;
    return true;
  });

  const baseDate = new Date(event.dateTime);
  const dateStrip = [0, 1, 2, 3].map((offset) => {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + offset);
    return {
      offset,
      dayNum: d.toLocaleDateString(undefined, { day: '2-digit' }),
      weekday: d.toLocaleDateString(undefined, { weekday: 'short' }),
      month: d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
    };
  });

  const isPast = new Date(event.dateTime) <= new Date();
  const soldOut = event.seatsAvailable <= 0;
  const unitPrice = Number(event.ticketPrice);
  const ticketCount = selectedSeats.length;
  const totalPreview = (unitPrice * ticketCount).toFixed(2);

  const handleLanguageChange = (lang: string): void => {
    setSearchParams({ lang });
  };

  const handleToggleSeat = (seatId: string): void => {
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((s) => s !== seatId) : [...prev, seatId],
    );
  };

  const handleConfirmBooking = (): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (ticketCount < 1) return;
    setBookingSuccess(null);
    bookMutation.mutate(ticketCount);
  };

  return (
    <div className="space-y-6 pb-14">
      {/* Top Movie / Event Header (Reference Image 5) */}
      <div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
        <Link
          to={`/events/${event.id}`}
          aria-label="Back to event details"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div
          className={`flex h-16 w-12 shrink-0 items-end rounded-lg bg-gradient-to-br ${visual.gradient} p-1.5 text-[9px] font-bold text-white shadow`}
        >
          {event.category}
        </div>

        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">{event.name}</h1>
          <p className="text-xs text-muted-foreground">
            {event.category} · {languages.join(', ')} · ${unitPrice.toFixed(2)} per ticket
          </p>
        </div>
      </div>

      {/* Date Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <span className="mr-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
          {dateStrip[0].month}
        </span>
        {dateStrip.map((d) => {
          const active = d.offset === selectedDayOffset;
          return (
            <button
              key={d.offset}
              type="button"
              onClick={() => setSelectedDayOffset(d.offset)}
              className={`flex min-w-[52px] flex-col items-center rounded-xl px-3 py-2 text-xs transition-colors ${
                active
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'border border-border bg-card text-foreground hover:bg-muted'
              }`}
            >
              <span className="text-sm font-bold">{d.dayNum}</span>
              <span className="text-[11px] opacity-80">{d.weekday}</span>
            </button>
          );
        })}
      </div>

      {/* Language & Format Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </span>

        {languages.length > 1 ? (
          <Select value={selectedLanguage} onValueChange={handleLanguageChange}>
            <SelectTrigger className="h-8 w-auto gap-1.5 rounded-full border-indigo-400/60 bg-indigo-500/10 px-3.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {languages.map((lang) => (
                <SelectItem key={lang} value={lang}>
                  {lang}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="rounded-full border border-indigo-400/60 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            {selectedLanguage}
          </span>
        )}

        {(['ALL', '2D', '3D', 'Standard'] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            onClick={() => setFormatFilter(fmt)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              formatFilter === fmt
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-card text-foreground hover:bg-muted'
            }`}
          >
            {fmt === 'ALL' ? 'All Formats' : fmt}
          </button>
        ))}

        {(['Morning', 'Evening'] as const).map((period) => (
          <button
            key={period}
            type="button"
            onClick={() => setPeriodFilter((prev) => (prev === period ? 'ALL' : period))}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              periodFilter === period
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-card text-foreground hover:bg-muted'
            }`}
          >
            {period === 'Evening' ? 'After 5 PM' : period}
          </button>
        ))}
      </div>

      {/* Availability Legend */}
      <div className="flex flex-wrap items-center gap-5 rounded-xl border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Available ({event.seatsAvailable} seats left)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          Filling fast
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          Almost full
        </span>
      </div>

      {bookingSuccess && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700 dark:text-emerald-300"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {bookingSuccess}
          </span>
          <Link to="/bookings" className="underline underline-offset-4">
            Go to My Bookings
          </Link>
        </div>
      )}

      {/* Venue & Showtime Slots Card */}
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold text-foreground">{event.venue}</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {selectedLanguage} · {event.seatsAvailable} / {event.totalSeats} seats available
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          {filteredShowtimes.map((slot) => {
            const isSelected = selectedShowtime?.id === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                disabled={isPast || soldOut}
                onClick={() => {
                  setSelectedShowtime(slot);
                  setSelectedSeats([]);
                }}
                className={`min-w-[116px] rounded-xl border px-4 py-2.5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-600/10 text-indigo-700 dark:text-indigo-300'
                    : 'border-border bg-background hover:border-foreground/50'
                }`}
              >
                <p className="text-sm font-semibold">{slot.time}</p>
                <p className="text-[10px] text-muted-foreground uppercase">{slot.format}</p>
              </button>
            );
          })}
        </div>

        {/* Theater Seat Map + Confirmation Bar once a Showtime is Selected */}
        {selectedShowtime && !isPast && !soldOut && (
          <div className="mt-4 space-y-4">
            <TheaterSeatMap
              totalSeats={event.totalSeats}
              seatsAvailable={event.seatsAvailable}
              ticketPrice={unitPrice}
              selectedSeats={selectedSeats}
              onToggleSeat={handleToggleSeat}
            />

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {selectedLanguage} · {selectedShowtime.time} ({selectedShowtime.format})
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {ticketCount > 0
                    ? `Seats: ${selectedSeats.join(', ')} · Total: $${totalPreview}`
                    : 'Select one or more seats from the theater map above.'}
                </p>
              </div>

              <Button
                size="lg"
                disabled={ticketCount < 1 || bookMutation.isPending}
                onClick={handleConfirmBooking}
                className="rounded-full bg-zinc-900 px-6 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {bookMutation.isPending
                  ? 'Booking...'
                  : ticketCount > 0
                    ? `Confirm ${ticketCount} Seat${ticketCount > 1 ? 's' : ''} ($${totalPreview})`
                    : 'Select Seats'}
              </Button>
            </div>
          </div>
        )}

        {bookMutation.error && (
          <div role="alert" className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
            {bookMutation.error instanceof ApiError
              ? bookMutation.error.message
              : 'Booking failed. Please try again.'}
          </div>
        )}
      </div>
    </div>
  );
}
