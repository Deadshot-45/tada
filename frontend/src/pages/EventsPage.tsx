import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchEvents } from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import type { EventItem, EventSearchFilters } from '../types/api';

const EMPTY_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function EventsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<EventSearchFilters>(EMPTY_FILTERS);
  const debouncedFilters = useDebounce(filters, 300);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['events', debouncedFilters],
    queryFn: () => fetchEvents(debouncedFilters),
  });

  const updateFilter = (field: keyof EventSearchFilters, value: string): void => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleBookClick = (event: EventItem): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSelectedEvent(event);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Upcoming Events</h1>
        <p className="text-sm text-muted-foreground">
          Search, filter, and book tickets in real time.
        </p>
      </div>

      <Card className="grid gap-3 p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <Input
          type="text"
          placeholder="Search event name..."
          value={filters.name ?? ''}
          onChange={(e) => updateFilter('name', e.target.value)}
        />
        <Input
          type="text"
          placeholder="Filter by venue..."
          value={filters.venue ?? ''}
          onChange={(e) => updateFilter('venue', e.target.value)}
        />
        <Input
          type="text"
          placeholder="Exact category (e.g. TECH)"
          value={filters.category ?? ''}
          onChange={(e) => updateFilter('category', e.target.value)}
        />
        <div className="flex gap-2">
          <Input
            type="number"
            min={0}
            placeholder="Min $"
            value={filters.minPrice ?? ''}
            onChange={(e) => updateFilter('minPrice', e.target.value)}
            className="w-1/2"
          />
          <Input
            type="number"
            min={0}
            placeholder="Max $"
            value={filters.maxPrice ?? ''}
            onChange={(e) => updateFilter('maxPrice', e.target.value)}
            className="w-1/2"
          />
        </div>
        <div className="flex items-center gap-2 sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">From</label>
          <Input
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) => updateFilter('startDate', e.target.value)}
          />
          <label className="text-xs font-medium text-muted-foreground">To</label>
          <Input
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) => updateFilter('endDate', e.target.value)}
          />
        </div>
        <div className="flex justify-end sm:col-span-2">
          <Button type="button" variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>
            Reset Filters
          </Button>
        </div>
      </Card>

      {isLoading && <p className="text-sm text-muted-foreground">Loading events...</p>}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          Failed to load events.
        </div>
      )}

      {!isLoading && !error && events.length === 0 && (
        <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
          No events match your current filters.
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => {
          const isPast = new Date(event.dateTime) <= new Date();
          const soldOut = event.seatsAvailable <= 0;

          return (
            <Card key={event.id} className="flex flex-col justify-between shadow-sm">
              <CardHeader className="space-y-3 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge>{event.category}</Badge>
                  <span className="font-mono text-xs text-muted-foreground">
                    {event.eventCode}
                  </span>
                </div>
                <CardTitle>{event.name}</CardTitle>
              </CardHeader>

              <CardContent className="space-y-1.5 pb-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">{event.venue}</p>
                <p className="text-xs tabular-nums">{new Date(event.dateTime).toLocaleString()}</p>
                {event.description && <p className="line-clamp-2 pt-1">{event.description}</p>}
              </CardContent>

              <CardFooter className="justify-between border-t border-border pt-4">
                <div>
                  <p className="font-display text-base font-bold text-foreground tabular-nums">
                    ${Number(event.ticketPrice).toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {event.seatsAvailable} / {event.totalSeats} seats left
                  </p>
                </div>
                <Button
                  type="button"
                  disabled={isPast || soldOut}
                  onClick={() => handleBookClick(event)}
                >
                  {isPast ? 'Ended' : soldOut ? 'Sold Out' : 'Book'}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {selectedEvent && (
        <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  );
}
