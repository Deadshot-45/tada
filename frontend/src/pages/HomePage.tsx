import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ArrowRight, Calendar as CalendarIcon, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchEvents } from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Calendar } from '../components/ui/calendar';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { useAuth } from '../context/AuthContext';
import type { EventItem, EventSearchFilters } from '../types/api';

const DEFAULT_CATEGORIES = ['CONCERT', 'SPORTS', 'CONFERENCE', 'THEATRE', 'TECH'];

function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatPrice(value: string | number): string {
  const num = Number(value);
  return Number.isNaN(num) ? '$0.00' : `$${num.toFixed(2)}`;
}

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<EventSearchFilters>({});
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const { data: events = [], isLoading, error, refetch } = useQuery({
    queryKey: ['events', appliedFilters],
    queryFn: () => fetchEvents(appliedFilters),
  });

  const categories = useMemo(() => {
    const fromEvents = events.map((ev) => ev.category.toUpperCase());
    return Array.from(new Set([...DEFAULT_CATEGORIES, ...fromEvents]));
  }, [events]);

  const featuredEvent = useMemo(() => {
    const withSeats = events.find((ev) => ev.seatsAvailable > 0);
    return withSeats ?? events[0] ?? null;
  }, [events]);

  const handleHeroSearch = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const nextFilters: EventSearchFilters = {};
    if (searchText.trim()) {
      nextFilters.name = searchText.trim();
    }
    if (selectedDate) {
      nextFilters.startDate = selectedDate.toLocaleDateString('en-CA');
    }
    if (selectedCategory && selectedCategory !== 'ALL') {
      nextFilters.category = selectedCategory;
    }
    setAppliedFilters(nextFilters);

    const target = document.getElementById('upcoming-events');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCategoryFilter = (category: string): void => {
    setSelectedCategory(category);
    setAppliedFilters((prev) => ({
      ...prev,
      category: category || undefined,
    }));
  };

  const handleResetFilters = (): void => {
    setSearchText('');
    setSelectedDate(undefined);
    setSelectedCategory('');
    setAppliedFilters({});
  };

  const handleBookClick = (event: EventItem): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSelectedEvent(event);
  };

  return (
    <div className="bg-background text-foreground">
      {/* Box-Office Hero */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
          <div className="space-y-8 lg:col-span-7">
            <div className="space-y-4">
              <h1 className="font-display text-4xl leading-[0.94] font-black tracking-tight text-foreground uppercase sm:text-6xl lg:text-[4.25rem]">
                Experience
                <br />
                Every Moment
                <br />
                <span className="text-brand-accent">Live</span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Find concerts, sports, conferences, and theatre near you. Reserve verified seats
                directly from live venue inventory.
              </p>
            </div>

            <form
              onSubmit={handleHeroSearch}
              className="rounded-xl border border-border bg-card p-2 shadow-sm"
            >
              <div className="grid gap-2 sm:grid-cols-12">
                <label className="relative flex items-center sm:col-span-5">
                  <span className="sr-only">Search events</span>
                  <Search
                    className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search events..."
                    className="border-0 pl-9"
                  />
                </label>

                <div className="sm:col-span-3">
                  <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label="Filter from date"
                        className="h-10 w-full justify-start gap-2 rounded-lg bg-background px-3 text-sm font-normal text-foreground hover:bg-accent"
                      >
                        <CalendarIcon
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {selectedDate ? format(selectedDate, 'MMM d, yyyy') : 'Select date'}
                        </span>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start">
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(date) => {
                          setSelectedDate(date);
                          setDatePickerOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="relative flex items-center sm:col-span-2">
                  <Select
                    value={selectedCategory || 'ALL'}
                    onValueChange={(value) => setSelectedCategory(value === 'ALL' ? '' : value)}
                  >
                    <SelectTrigger
                      aria-label="Event category"
                      className="h-10 w-full border-0 bg-background"
                    >
                      <SelectValue placeholder="All" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button type="submit" className="sm:col-span-2">
                  <span>Find</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </form>
          </div>

          {/* Right Column: Ticket-Stub Box-Office Card */}
          <div className="lg:col-span-5">
            <Card className="shadow-sm">
              <CardHeader className="flex-row items-start justify-between space-y-0 gap-4">
                <div className="space-y-1.5">
                  <Badge>{featuredEvent ? featuredEvent.category : 'BOX OFFICE'}</Badge>
                  <CardTitle className="text-2xl font-extrabold">
                    {featuredEvent ? featuredEvent.name : 'No Upcoming Events Yet'}
                  </CardTitle>
                </div>
                {featuredEvent && (
                  <Badge variant="secondary" className="px-3 py-1 text-sm font-bold tabular-nums">
                    {formatPrice(featuredEvent.ticketPrice)}
                  </Badge>
                )}
              </CardHeader>

              <CardContent>
                {featuredEvent ? (
                  <>
                    <dl className="space-y-2 text-sm text-muted-foreground">
                      <div className="flex justify-between gap-4">
                        <dt>Venue</dt>
                        <dd className="text-right font-medium text-foreground">
                          {featuredEvent.venue}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt>Date</dt>
                        <dd className="text-right text-foreground tabular-nums">
                          {formatEventDate(featuredEvent.dateTime)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt>Code</dt>
                        <dd className="text-right font-mono text-xs text-foreground">
                          {featuredEvent.eventCode}
                        </dd>
                      </div>
                    </dl>

                    <div className="my-5 border-t border-dashed border-border" />

                    <div className="flex items-center justify-between gap-4">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          featuredEvent.seatsAvailable > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-destructive'
                        }`}
                      >
                        {featuredEvent.seatsAvailable > 0
                          ? `${featuredEvent.seatsAvailable} of ${featuredEvent.totalSeats} seats left`
                          : 'Sold out'}
                      </span>

                      <Button
                        type="button"
                        disabled={featuredEvent.seatsAvailable === 0}
                        onClick={() => handleBookClick(featuredEvent)}
                      >
                        {featuredEvent.seatsAvailable === 0 ? 'Sold Out' : 'Book Tickets'}
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Events published by organizers will appear here with live seat counts.
                    </p>
                    <Button asChild variant="outline">
                      <Link to="/events">Open Full Schedule</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Upcoming Events List */}
      <section id="upcoming-events" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Upcoming Events
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select an event to reserve seats at its listed ticket price.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={selectedCategory === '' ? 'default' : 'outline'}
              onClick={() => handleCategoryFilter('')}
            >
              All
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={selectedCategory === cat ? 'default' : 'outline'}
                onClick={() => handleCategoryFilter(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>

        {isLoading && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((slot) => (
              <Card key={slot} className="h-52 opacity-60" />
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive"
          >
            <span>Unable to load events: {error.message}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        )}

        {!isLoading && !error && events.length === 0 && (
          <Card className="mt-8 p-10 text-center">
            <p className="text-base font-medium text-foreground">No events match your filters.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Clear your search or choose another category to view all upcoming events.
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={handleResetFilters}>
              Reset Filters
            </Button>
          </Card>
        )}

        {!isLoading && !error && events.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const isPast = new Date(event.dateTime) <= new Date();
              const isSoldOut = event.seatsAvailable === 0;
              const disabled = isPast || isSoldOut;

              return (
                <Card
                  key={event.id}
                  className="flex flex-col justify-between transition-colors hover:border-foreground/25"
                >
                  <CardHeader className="space-y-3 pb-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <Badge>{event.category}</Badge>
                      <span className="font-mono text-muted-foreground">{event.eventCode}</span>
                    </div>

                    <CardTitle>{event.name}</CardTitle>

                    {event.description && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {event.description}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="pb-4">
                    <dl className="space-y-1.5 text-xs text-muted-foreground">
                      <div className="flex justify-between gap-2">
                        <dt>Venue</dt>
                        <dd className="text-right font-medium text-foreground">{event.venue}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Date</dt>
                        <dd className="text-right text-foreground tabular-nums">
                          {formatEventDate(event.dateTime)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Seats</dt>
                        <dd
                          className={`text-right font-semibold tabular-nums ${
                            isSoldOut
                              ? 'text-destructive'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {event.seatsAvailable} / {event.totalSeats}
                        </dd>
                      </div>
                    </dl>
                  </CardContent>

                  <CardFooter className="justify-between border-t border-border pt-4">
                    <span className="font-display text-xl font-bold text-foreground tabular-nums">
                      {formatPrice(event.ticketPrice)}
                    </span>

                    <Button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleBookClick(event)}
                    >
                      {isPast ? 'Ended' : isSoldOut ? 'Sold Out' : 'Book Tickets'}
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {selectedEvent && (
        <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  );
}
