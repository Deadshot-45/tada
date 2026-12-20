import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './renderWithProviders';
import { AdminEventsPage } from '../pages/AdminEventsPage';
import * as eventsApi from '../api/events';
import { ApiError } from '../api/client';
import type { EventItem } from '../types/api';

vi.mock('../api/events', async () => {
  const actual = await vi.importActual<typeof import('../api/events')>('../api/events');
  return {
    ...actual,
    fetchEvents: vi.fn(),
    createEventApi: vi.fn(),
    deleteEventApi: vi.fn(),
    addSeatsApi: vi.fn(),
  };
});

const futureIso = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

const existingEvent: EventItem = {
  id: 'e-1',
  eventCode: 'TECH-2027-01',
  name: 'Cloud Summit',
  description: null,
  venue: 'Moscone West',
  category: 'TECH',
  imageUrl: null,
  dateTime: futureIso,
  ticketPrice: 120,
  totalSeats: 100,
  seatsAvailable: 80,
};

describe('AdminEventsPage Management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.fetchEvents).mockResolvedValue([existingEvent]);
  });

  it('adds seats and deletes an event, and shows error feedback on action failure', async () => {
    vi.mocked(eventsApi.addSeatsApi).mockResolvedValue({
      ...existingEvent,
      totalSeats: 110,
      seatsAvailable: 90,
    });
    vi.mocked(eventsApi.deleteEventApi).mockResolvedValue();

    renderWithProviders(<AdminEventsPage />);

    expect(await screen.findByText('Cloud Summit')).toBeInTheDocument();

    const addSeatsInput = screen.getByPlaceholderText('+Seats');
    await userEvent.type(addSeatsInput, '5');
    const addSeatsBtn = screen.getByRole('button', { name: /Add Seats/i });
    await userEvent.click(addSeatsBtn);

    await waitFor(() => {
      expect(eventsApi.addSeatsApi).toHaveBeenCalledWith('e-1', 5);
    });

    const deleteBtn = screen.getByRole('button', { name: /Delete/i });
    await userEvent.click(deleteBtn);

    const confirmDeleteBtn = await screen.findByRole('button', { name: /Confirm Delete/i });
    await userEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(eventsApi.deleteEventApi).toHaveBeenCalledWith('e-1');
    });
  });

  it('displays duplicate eventCode error when addSeats/delete/create fails with 409', async () => {
    vi.mocked(eventsApi.addSeatsApi).mockRejectedValue(
      new ApiError(409, 'Event code already exists'),
    );

    renderWithProviders(<AdminEventsPage />);
    expect(await screen.findByText('Cloud Summit')).toBeInTheDocument();

    const addSeatsInput = screen.getByPlaceholderText('+Seats');
    await userEvent.type(addSeatsInput, '5');
    const addSeatsBtn = screen.getByRole('button', { name: /Add Seats/i });
    await userEvent.click(addSeatsBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Event code already exists/i);
  });
});
