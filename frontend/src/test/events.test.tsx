import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './renderWithProviders';
import { EventsPage } from '../pages/events/EventsPage';
import * as eventsApi from '../api/events';
import type { EventItem } from '../types/api';

vi.mock('../api/events', async () => {
  const actual = await vi.importActual<typeof import('../api/events')>('../api/events');
  return {
    ...actual,
    fetchEvents: vi.fn(),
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
    vi.mocked(eventsApi.fetchEvents).mockResolvedValue(sampleEvents);
  });

  it('renders loading skeleton cards while events are loading', () => {
    vi.mocked(eventsApi.fetchEvents).mockImplementation(() => new Promise(() => {}));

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
        expect(eventsApi.fetchEvents).toHaveBeenLastCalledWith(
          expect.objectContaining({
            name: 'Neon',
            venue: 'Austin',
            category: 'CONCERT',
            minPrice: '20',
            maxPrice: '100',
          }),
        );
      },
      { timeout: 1500 },
    );
  });
});
