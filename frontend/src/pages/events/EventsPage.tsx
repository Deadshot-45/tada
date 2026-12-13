import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Ticket } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { fetchEvents } from "../../api/events";
import { BookingModal } from "../../components/BookingModal";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { useAuth } from "../../context/AuthContext";
import { useDebounce } from "../../hooks/useDebounce";
import {
  formatOnwardsPrice,
  formatShortEventDate,
  getCategoryVisual,
  getEventImageUrl,
  isMovieEvent,
} from "../../lib/eventVisuals";
import type { EventItem, EventSearchFilters } from "../../types/api";
import { EventLoading } from "./EventLoading";

const EMPTY_FILTERS: EventSearchFilters = {
  name: "",
  venue: "",
  category: "",
  startDate: "",
  endDate: "",
  minPrice: "",
  maxPrice: "",
};

export function EventsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<EventSearchFilters>(EMPTY_FILTERS);
  const debouncedFilters = useDebounce(filters, 300);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const {
    data: events = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["events", debouncedFilters],
    queryFn: () => fetchEvents(debouncedFilters),
  });

  const updateFilter = (
    field: keyof EventSearchFilters,
    value: string,
  ): void => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleBookClick = (event: EventItem): void => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (isMovieEvent(event.category)) {
      navigate(`/events/${event.id}/book`);
      return;
    }
    setSelectedEvent(event);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Upcoming Events
        </h1>
        <p className="text-sm text-muted-foreground">
          Search, filter, and book tickets in real time.
        </p>
      </div>

      <Card className="grid gap-3 p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <Input
          type="text"
          placeholder="Search event name..."
          value={filters.name ?? ""}
          onChange={(e) => updateFilter("name", e.target.value)}
        />
        <Input
          type="text"
          placeholder="Filter by venue..."
          value={filters.venue ?? ""}
          onChange={(e) => updateFilter("venue", e.target.value)}
        />
        <Input
          type="text"
          placeholder="Exact category (e.g. TECH)"
          value={filters.category ?? ""}
          onChange={(e) => updateFilter("category", e.target.value)}
        />
        <div className="flex gap-2">
          <Input
            type="number"
            min={0}
            placeholder="Min $"
            value={filters.minPrice ?? ""}
            onChange={(e) => updateFilter("minPrice", e.target.value)}
            className="w-1/2"
          />
          <Input
            type="number"
            min={0}
            placeholder="Max $"
            value={filters.maxPrice ?? ""}
            onChange={(e) => updateFilter("maxPrice", e.target.value)}
            className="w-1/2"
          />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <label className="w-10 shrink-0 text-xs font-medium text-muted-foreground">
              From
            </label>
            <Input
              type="date"
              value={filters.startDate ?? ""}
              onChange={(e) => updateFilter("startDate", e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-10 shrink-0 text-xs font-medium text-muted-foreground">
              To
            </label>
            <Input
              type="date"
              value={filters.endDate ?? ""}
              onChange={(e) => updateFilter("endDate", e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end sm:col-span-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setFilters(EMPTY_FILTERS)}
          >
            Reset Filters
          </Button>
        </div>
      </Card>

      {isLoading && <EventLoading />}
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

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {events.map((event) => {
          const visual = getCategoryVisual(event.category);
          const imageUrl = event.imageUrl || getEventImageUrl(event.category);
          const isPast = new Date(event.dateTime) <= new Date();
          const soldOut = event.seatsAvailable <= 0;

          return (
            <article
              key={event.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <Link
                to={`/events/${event.id}`}
                className={`relative block aspect-[16/10] overflow-hidden bg-gradient-to-br ${visual.gradient}`}
              >
                <img
                  src={imageUrl}
                  alt={event.name}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
                  <Badge className="border-0 bg-black/50 text-[10px] font-semibold text-white backdrop-blur">
                    {event.category}
                  </Badge>
                  <span className="rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
                    {isPast
                      ? "Ended"
                      : soldOut
                        ? "Sold out"
                        : `${event.seatsAvailable} left`}
                  </span>
                </div>
                <div className="absolute right-3 bottom-3 left-3">
                  <p className="font-mono text-[10px] text-white/75">
                    {event.eventCode}
                  </p>
                  <h2 className="font-display text-lg font-bold text-white line-clamp-1">
                    {event.name}
                  </h2>
                </div>
              </Link>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    {formatShortEventDate(event.dateTime)}
                  </p>
                  <p className="flex items-center gap-1 text-sm font-medium text-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="line-clamp-1">{event.venue}</span>
                  </p>
                  {event.description && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {event.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
                  <div>
                    <p className="font-display text-sm font-bold text-foreground tabular-nums">
                      {formatOnwardsPrice(event.ticketPrice)}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {event.seatsAvailable} / {event.totalSeats} seats left
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPast || soldOut}
                    onClick={() => handleBookClick(event)}
                    className="rounded-full px-4"
                  >
                    <Ticket className="mr-1.5 h-3.5 w-3.5" />
                    {isPast ? "Ended" : soldOut ? "Sold Out" : "Book"}
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}
