import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './renderWithProviders';
import { Navbar } from '../components/Navbar';
import { HomePage } from '../pages/home/HomePage';
import * as eventsApi from '../api/events';
import {
  extractCityAndArea,
  filterEventsByCity,
  formatLocationLabel,
} from '../lib/location';
import type { EventItem } from '../types/api';

vi.mock('../api/events', async () => {
  const actual = await vi.importActual<typeof import('../api/events')>('../api/events');
  return {
    ...actual,
    fetchFeaturedEvents: vi.fn(),
    fetchEventsPage: vi.fn(),
  };
});

const indoreEvent: EventItem = {
  id: 'evt-indore',
  eventCode: 'IND01',
  name: 'Indore Indie Live',
  description: 'Live music',
  venue: 'Sapna Sangeeta Lumiere, Indore',
  category: 'CONCERT',
  imageUrl: null,
  dateTime: '2026-12-28T19:00:00.000Z',
  ticketPrice: 40,
  totalSeats: 100,
  seatsAvailable: 60,
  seatingMode: 'TIER_ONLY',
  showtimes: [],
  seatTiers: [],
};

describe('web location utilities and city filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('extracts city and area, formats labels, and filters events by city', () => {
    expect(
      extractCityAndArea({
        city: 'Bengaluru',
        suburb: 'Indiranagar',
        state: 'Karnataka',
      }),
    ).toEqual({ city: 'Bengaluru', area: 'Indiranagar' });

    expect(formatLocationLabel(null)).toBe('Select City & Area');
    expect(formatLocationLabel({ city: 'Delhi', area: 'Hauz Khas' })).toBe('Hauz Khas, Delhi');
    expect(formatLocationLabel({ city: 'Chennai', area: null })).toBe('Chennai');

    const sample = [
      { id: '1', venue: 'Sapna Sangeeta Lumiere, Indore' },
      { id: '2', venue: 'PVR IMAX, Mumbai' },
    ];
    expect(filterEventsByCity(sample, 'indore').map((e) => e.id)).toEqual(['1']);
    expect(filterEventsByCity(sample, '').map((e) => e.id)).toEqual(['1', '2']);
  });

  it('selects a city from Navbar LocationPickerModal and filters HomePage featured and paginated events', async () => {
    vi.mocked(eventsApi.fetchFeaturedEvents).mockResolvedValue([indoreEvent]);
    vi.mocked(eventsApi.fetchEventsPage).mockResolvedValue({
      events: [indoreEvent],
      pagination: { page: 1, limit: 15, total: 1, totalPages: 1, hasMore: false },
    });

    renderWithProviders(
      <>
        <Navbar />
        <HomePage />
      </>,
    );

    const locationTriggers = screen.getAllByRole('button', { name: /Choose location/i });
    await userEvent.click(locationTriggers[0]);

    await userEvent.click(screen.getByRole('button', { name: 'Indore' }));
    await userEvent.click(screen.getByRole('button', { name: /Save Location/i }));

    await waitFor(() => {
      expect(eventsApi.fetchFeaturedEvents).toHaveBeenCalledWith(5, 'Indore');
      expect(eventsApi.fetchEventsPage).toHaveBeenCalledWith(
        expect.objectContaining({ venue: 'Indore' }),
        expect.objectContaining({ page: 1, limit: 15 }),
      );
    });

    expect(localStorage.getItem('tada_user_location')).toContain('Indore');
  });

  it('shows city-specific empty state when no events exist in selected city', async () => {
    localStorage.setItem(
      'tada_user_location',
      JSON.stringify({ city: 'Pune', area: null, filterByCity: true }),
    );
    vi.mocked(eventsApi.fetchFeaturedEvents).mockResolvedValue([]);
    vi.mocked(eventsApi.fetchEventsPage).mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 15, total: 0, totalPages: 1, hasMore: false },
    });

    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/No events available in Pune\./i)).toBeInTheDocument();
  });
});
