import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { fetchEvents } from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { useAuth } from '../context/AuthContext';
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
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['events', filters],
    queryFn: () => fetchEvents(filters),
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
          <p className="text-sm text-slate-600">Search, filter, and book tickets in real time.</p>
        </div>
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="text"
          placeholder="Search event name..."
          value={filters.name ?? ''}
          onChange={(e) => updateFilter('name', e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="text"
          placeholder="Filter by venue..."
          value={filters.venue ?? ''}
          onChange={(e) => updateFilter('venue', e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="text"
          placeholder="Exact category (e.g. TECH)"
          value={filters.category ?? ''}
          onChange={(e) => updateFilter('category', e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <div className="flex gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min $"
            value={filters.minPrice ?? ''}
            onChange={(e) => updateFilter('minPrice', e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            placeholder="Max $"
            value={filters.maxPrice ?? ''}
            onChange={(e) => updateFilter('maxPrice', e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2 sm:col-span-2">
          <label className="text-xs font-medium text-slate-600">From</label>
          <input
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) => updateFilter('startDate', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <label className="text-xs font-medium text-slate-600">To</label>
          <input
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) => updateFilter('endDate', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex justify-end sm:col-span-2">
          <button
            type="button"
            onClick={() => setFilters(EMPTY_FILTERS)}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {isLoading && <p className="text-sm text-slate-600">Loading events...</p>}
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Failed to load events.
        </div>
      )}

      {!isLoading && !error && events.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No events match your current filters.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => {
          const isPast = new Date(event.dateTime) <= new Date();
          const soldOut = event.seatsAvailable <= 0;

          return (
            <article
              key={event.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {event.category}
                  </span>
                  <span className="text-xs font-mono text-slate-500">{event.eventCode}</span>
                </div>
                <h2 className="mt-3 text-lg font-semibold text-slate-900">{event.name}</h2>
                <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(event.dateTime).toLocaleString()}
                </p>
                {event.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{event.description}</p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <p className="text-base font-bold text-slate-900">
                    ${Number(event.ticketPrice).toFixed(2)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {event.seatsAvailable} / {event.totalSeats} seats left
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPast || soldOut}
                  onClick={() => handleBookClick(event)}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isPast ? 'Ended' : soldOut ? 'Sold Out' : 'Book'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {selectedEvent && (
        <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  );
}
