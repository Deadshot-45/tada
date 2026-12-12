import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  SlidersHorizontal,
  Ticket,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchEvents } from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Calendar } from '../components/ui/calendar';
import { Input } from '../components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import {
  formatOnwardsPrice,
  formatShortEventDate,
  getCategoryVisual,
} from '../lib/eventVisuals';
import type { EventItem, EventSearchFilters } from '../types/api';

const QUICK_CATEGORIES = ['MOVIE', 'CONCERT', 'TECH', 'SPORTS', 'THEATRE', 'CONFERENCE'];

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [heroIndex, setHeroIndex] = useState(0);
  const [searchText, setSearchText] = useState('');
  const debouncedSearchText = useDebounce(searchText, 300);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [underFifty, setUnderFifty] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const activeFilters = useMemo<EventSearchFilters>(() => {
    const next: EventSearchFilters = {};
    if (debouncedSearchText.trim()) next.name = debouncedSearchText.trim();
    if (selectedCategory) next.category = selectedCategory;
    if (selectedDate) next.startDate = selectedDate.toLocaleDateString('en-CA');
    if (underFifty) next.maxPrice = '50';
    return next;
  }, [debouncedSearchText, selectedCategory, selectedDate, underFifty]);

  const { data: allEvents = [] } = useQuery({
    queryKey: ['events', 'spotlight'],
    queryFn: () => fetchEvents({}),
  });

  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['events', activeFilters],
    queryFn: () => fetchEvents(activeFilters),
  });

  const spotlightEvents = useMemo(
    () => allEvents.filter((ev) => ev.seatsAvailable > 0).slice(0, 5),
    [allEvents],
  );

  const activeHero =
    spotlightEvents.length > 0 ? spotlightEvents[heroIndex % spotlightEvents.length] : null;
  const heroVisual = activeHero ? getCategoryVisual(activeHero.category) : null;

  const categories = useMemo(() => {
    const fromEvents = allEvents.map((ev) => ev.category.toUpperCase());
    return Array.from(new Set([...QUICK_CATEGORIES, ...fromEvents]));
  }, [allEvents]);

  const handleBookClick = (event: EventItem): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSelectedEvent(event);
  };

  const resetFilters = (): void => {
    setSearchText('');
    setSelectedCategory('');
    setSelectedDate(undefined);
    setUnderFifty(false);
  };

  const hasActiveFilters = Boolean(searchText || selectedCategory || selectedDate || underFifty);

  return (
    <div className="space-y-12 pb-16">
      {/* District-style Spotlight Hero Carousel */}
      {activeHero && heroVisual && (
        <section className="relative overflow-hidden border-b border-border/60 bg-background">
          <div
            className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${heroVisual.ambient} opacity-80 blur-2xl`}
          />
          <div className="relative mx-auto px-4 py-10 sm:py-14">
            <div className="flex items-center gap-4">
              {spotlightEvents.length > 1 && (
                <button
                  type="button"
                  aria-label="Previous featured event"
                  onClick={() =>
                    setHeroIndex((i) => (i - 1 + spotlightEvents.length) % spotlightEvents.length)
                  }
                  className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground shadow-sm backdrop-blur hover:bg-background md:flex"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}

              <div className="grid px-8 flex-1 items-center gap-8 md:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 text-md font-medium text-muted-foreground tabular-nums backdrop-blur">
                    <span className="size-2 rounded-full bg-indigo-500" />
                    {formatShortEventDate(activeHero.dateTime)}
                  </div>
                  <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                    {activeHero.name}
                  </h1>
                  <p className="text-sm font-semibold text-foreground/85 sm:text-base">
                    {activeHero.category} <span className="mx-1.5 text-muted-foreground">|</span>{' '}
                    {activeHero.venue}
                  </p>
                  <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {activeHero.description ??
                      `Join us at ${activeHero.venue} on ${formatShortEventDate(activeHero.dateTime)}.`}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Button
                      size="lg"
                      onClick={() => handleBookClick(activeHero)}
                      className="rounded-full bg-zinc-900 px-7 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                      Book now
                    </Button>
                    <Button asChild variant="outline" size="lg" className="rounded-full px-6">
                      <Link to={`/events/${activeHero.id}`}>View details</Link>
                    </Button>
                  </div>
                </div>

                {/* Portrait Poster Card */}
                <Link
                  to={`/events/${activeHero.id}`}
                  className="group mx-auto block w-56 sm:w-64"
                >
                  <div
                    className={`relative w-84 h-104 flex aspect-auto flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br ${heroVisual.gradient} p-5 text-white shadow-2xl ring-1 ring-white/15 transition-transform duration-300 group-hover:-translate-y-1`}
                  >
                    {activeHero.imageUrl && (
                      <>
                        <img
                          src={activeHero.imageUrl}
                          alt={activeHero.name}
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/45" />
                      </>
                    )}
                    <div className="relative flex items-center justify-between">
                      <span className="rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase backdrop-blur">
                        {activeHero.category}
                      </span>
                      <span className="font-mono text-[11px] text-white/85">
                        {activeHero.eventCode}
                      </span>
                    </div>

                    <div className="relative space-y-2">
                      <p className={`text-[11px] font-semibold tracking-widest uppercase ${heroVisual.accentText}`}>
                        {heroVisual.eyebrow}
                      </p>
                      <h2 className="font-display text-2xl leading-tight font-bold">
                        {activeHero.name}
                      </h2>
                      <p className="text-xs text-white/85">
                        {formatShortEventDate(activeHero.dateTime)}
                      </p>
                    </div>

                    <div className="relative flex items-center justify-between border-t border-white/15 pt-3 text-xs">
                      <span className="font-semibold">
                        {formatOnwardsPrice(activeHero.ticketPrice)}
                      </span>
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px]">
                        {activeHero.seatsAvailable} left
                      </span>
                    </div>
                  </div>
                </Link>
              </div>

              {spotlightEvents.length > 1 && (
                <button
                  type="button"
                  aria-label="Next featured event"
                  onClick={() => setHeroIndex((i) => (i + 1) % spotlightEvents.length)}
                  className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground shadow-sm backdrop-blur hover:bg-background md:flex"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>

            {spotlightEvents.length > 1 && (
              <div className="mt-8 flex items-center justify-center gap-1.5">
                {spotlightEvents.map((ev, idx) => (
                  <button
                    key={ev.id}
                    type="button"
                    aria-label={`Show spotlight ${idx + 1}`}
                    onClick={() => setHeroIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === heroIndex % spotlightEvents.length
                        ? 'w-6 bg-foreground'
                        : 'w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/60'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* All Events + Horizontal Pill Filter Bar */}
      <section className="mx-auto max-w-7xl space-y-6 px-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
            All events
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search events by name..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="rounded-full pl-9"
            />
          </div>
        </div>

        {/* Horizontal Filter Pills (Reference UI Image 2 & 3) */}
        <div className="flex flex-wrap items-center gap-2">
          <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="rounded-full gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {selectedDate ? format(selectedDate, 'MMM d') : 'Filters'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(d) => {
                  setSelectedDate(d);
                  setFiltersOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>

          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === ''
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-background text-foreground hover:bg-muted'
            }`}
          >
            All
          </button>

          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory((prev) => (prev === cat ? '' : cat))}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === cat
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              {cat}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setUnderFifty((prev) => !prev)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              underFifty
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-background text-foreground hover:bg-muted'
            }`}
          >
            Under $50
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Clear all
            </button>
          )}
        </div>

        {isLoading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-96 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            Failed to load events. Please refresh and try again.
          </div>
        )}

        {!isLoading && !error && events.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            No events match your selected filters.{' '}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-medium text-foreground underline underline-offset-4"
              >
                Reset filters
              </button>
            )}
          </div>
        )}

        {/* Poster Card Grid (Reference UI Image 3) */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {events.map((event) => {
            const visual = getCategoryVisual(event.category);
            const isPast = new Date(event.dateTime) <= new Date();
            const soldOut = event.seatsAvailable <= 0;

            return (
              <article
                key={event.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <Link
                  to={`/events/${event.id}`}
                  className={`relative flex aspect-[4/5] flex-col justify-between overflow-hidden bg-gradient-to-br ${visual.gradient} p-4 text-white`}
                >
                  {event.imageUrl && (
                    <>
                      <img
                        src={event.imageUrl}
                        alt={event.name}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/45" />
                    </>
                  )}
                  <div className="relative flex items-center justify-between gap-2">
                    <Badge className="border-0 bg-black/40 text-[10px] font-semibold text-white backdrop-blur">
                      {event.category}
                    </Badge>
                    <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium backdrop-blur">
                      {isPast ? 'Ended' : soldOut ? 'Sold out' : `${event.seatsAvailable} left`}
                    </span>
                  </div>

                  <div className="relative space-y-1.5">
                    <p className={`text-[10px] font-semibold tracking-widest uppercase ${visual.accentText}`}>
                      {visual.eyebrow}
                    </p>
                    <h3 className="font-display text-xl leading-snug font-bold line-clamp-2">
                      {event.name}
                    </h3>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                      {formatShortEventDate(event.dateTime)}
                    </p>
                    <Link
                      to={`/events/${event.id}`}
                      className="block font-semibold text-foreground line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                    >
                      {event.name}
                    </Link>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground line-clamp-1">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {event.venue}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
                    <span className="text-xs font-semibold text-foreground">
                      {formatOnwardsPrice(event.ticketPrice)}
                    </span>
                    <Button
                      size="sm"
                      disabled={isPast || soldOut}
                      onClick={() => handleBookClick(event)}
                      className="h-8 rounded-full px-3.5 text-xs"
                    >
                      <Ticket className="mr-1 h-3 w-3" />
                      {isPast ? 'Ended' : soldOut ? 'Sold out' : 'Book'}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {selectedEvent && (
        <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  );
}
