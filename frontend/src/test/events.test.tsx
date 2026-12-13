import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from './renderWithProviders';
import { EventsPage } from '../pages/events/EventsPage';
import { HomePage } from '../pages/home/HomePage';
import * as eventsApi from '../api/events';
import type { EventItem } from '../types/api';

vi.mock('../api/events', async () => {
  const actual = await vi.importActual<typeof import('../api/events')>('../api/events');
  return {
    ...actual,
    fetchEvents: vi.fn(),
    fetchEventsPage: vi.fn(),
    fetchFeaturedEvents: vi.fn(),
  };
});

const futureIso = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 'e-1',
    eventCode: 'CONC-2027-01',
    name: 'Neon Sounds Festival',
    description: 'Electronic live showcase',
    venue: 'Horizon Arena, Austin',
    category: 'CONCERT',
    imageUrl: null,
    dateTime: futureIso,
    ticketPrice: 45,
    totalSeats: 250,
    seatsAvailable: 24,
  },
];

describe('EventsPage Search & Filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(eventsApi.fetchEvents).mockResolvedValue(sampleEvents);
    vi.mocked(eventsApi.fetchEventsPage).mockResolvedValue({
      events: sampleEvents,
      pagination: { page: 1, limit: 15, total: sampleEvents.length, totalPages: 1, hasMore: false },
    });
  });

  it('renders loading skeleton cards while events are loading', () => {
    vi.mocked(eventsApi.fetchEventsPage).mockImplementation(() => new Promise(() => {}));

    renderWithProviders(<EventsPage />);

    expect(screen.getByRole('status', { name: /Loading events/i })).toBeInTheDocument();
  });

  it('renders upcoming events and passes search/filter criteria to fetchEvents', async () => {
    renderWithProviders(<EventsPage />);

    expect(await screen.findByText('Neon Sounds Festival')).toBeInTheDocument();
    expect(screen.getByText(/Horizon Arena, Austin/)).toBeInTheDocument();
    expect(screen.getByText(/CONCERT/)).toBeInTheDocument();
    expect(screen.getByText(/24 \/ 250 seats/i)).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText(/Search event name/i), 'Neon');
    await userEvent.type(screen.getByPlaceholderText(/Filter by venue/i), 'Austin');
    await userEvent.type(screen.getByPlaceholderText(/Exact category/i), 'CONCERT');
    await userEvent.type(screen.getByPlaceholderText(/Min \$/i), '20');
    await userEvent.type(screen.getByPlaceholderText(/Max \$/i), '100');

    await waitFor(
      () => {
        expect(eventsApi.fetchEventsPage).toHaveBeenLastCalledWith(
          expect.objectContaining({
            name: 'Neon',
            venue: 'Austin',
            category: 'CONCERT',
            minPrice: '20',
            maxPrice: '100',
          }),
          expect.objectContaining({ page: 1, limit: 15 }),
        );
      },
      { timeout: 1500 },
    );
  });

  it('navigates to /events/:id/book when clicking Book for an authenticated user instead of opening a modal', async () => {
    localStorage.setItem('tada_auth_token', 'jwt-user');
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'u-1', name: 'Bob', email: 'bob@tada.dev', role: 'USER' }),
    );

    renderWithProviders(
      <Routes>
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id/book" element={<div>Full Booking Page</div>} />
      </Routes>,
      { initialEntries: ['/events'] },
    );

    expect(await screen.findByText('Neon Sounds Festival')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Book/i }));

    expect(await screen.findByText('Full Booking Page')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fetches featured popular/trending events for HomePage hero and shows spotlight tags', async () => {
    const trendingHero: EventItem = {
      ...sampleEvents[0],
      id: 'hero-1',
      name: 'Trending Arena Show',
      spotlightTag: 'TRENDING',
    };
    const popularCard: EventItem = {
      ...sampleEvents[0],
      id: 'card-1',
      name: 'Popular Indie Night',
      spotlightTag: 'POPULAR',
    };

    vi.mocked(eventsApi.fetchFeaturedEvents).mockResolvedValue([trendingHero]);
    vi.mocked(eventsApi.fetchEventsPage).mockResolvedValue({
      events: [popularCard],
      pagination: { page: 1, limit: 15, total: 1, totalPages: 1, hasMore: false },
    });

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Trending Arena Show' })).toBeInTheDocument();
    expect(eventsApi.fetchFeaturedEvents).toHaveBeenCalledWith(5);
    expect(screen.getByText('Trending')).toBeInTheDocument();
    expect(screen.getByText('Popular')).toBeInTheDocument();
  });
});
