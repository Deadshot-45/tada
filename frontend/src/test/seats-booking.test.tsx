import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from './renderWithProviders';
import { TheaterSeatMap } from '../components/TheaterSeatMap';
import { EventBookingPage } from '../pages/EventBookingPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { EventDetailPage } from '../pages/EventDetailPage';
import * as eventsApi from '../api/events';
import { ApiError } from '../api/client';
import type { EventItem, SeatItem } from '../types/api';

vi.mock('../api/events', async () => {
  const actual = await vi.importActual<typeof import('../api/events')>('../api/events');
  return {
    ...actual,
    fetchEventById: vi.fn(),
    fetchEventSeats: vi.fn(),
    holdSeatsApi: vi.fn(),
    bookTicketsApi: vi.fn(),
  };
});

const futureIso = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

const mockEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'MOV-2027-01',
  name: 'Interstellar IMAX',
  description: '70mm screening',
  venue: 'IMAX Dome',
  category: 'MOVIE',
  imageUrl: null,
  dateTime: futureIso,
  ticketPrice: 25,
  totalSeats: 3,
  seatsAvailable: 2,
};

const mockSeats: SeatItem[] = [
  {
    id: 'seat-a1',
    eventId: 'evt-1',
    rowLabel: 'A',
    seatNumber: 1,
    price: 25,
    status: 'AVAILABLE',
    heldByUserId: null,
    holdExpiresAt: null,
  },
  {
    id: 'seat-a2',
    eventId: 'evt-1',
    rowLabel: 'A',
    seatNumber: 2,
    price: 25,
    status: 'HELD',
    heldByUserId: 'other-user',
    holdExpiresAt: new Date(Date.now() + 180_000).toISOString(),
  },
  {
    id: 'seat-a3',
    eventId: 'evt-1',
    rowLabel: 'A',
    seatNumber: 3,
    price: 25,
    status: 'BOOKED',
    heldByUserId: null,
    holdExpiresAt: null,
  },
];

describe('Seat Map, Hold & Booking Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders AVAILABLE, HELD (other user), and BOOKED seats with accessible labels and disables non-available seats', async () => {
    const onToggleSeat = vi.fn();
    renderWithProviders(
      <TheaterSeatMap
        totalSeats={3}
        seatsAvailable={2}
        ticketPrice={25}
        seats={mockSeats}
        currentUserId="user-1"
        selectedSeats={[]}
        selectedTierName={null}
        onToggleSeat={onToggleSeat}
      />,
    );

    const a1 = screen.getByRole('button', { name: /Row A Seat 1 - Available/i });
    const a2 = screen.getByRole('button', { name: /Row A Seat 2 - Held/i });
    const a3 = screen.getByRole('button', { name: /Row A Seat 3 - Booked/i });

    expect(a1).toBeEnabled();
    expect(a2).toBeDisabled();
    expect(a3).toBeDisabled();

    await userEvent.click(a1);
    expect(onToggleSeat).toHaveBeenCalledWith('seat-a1', null);
  });

  it('holds selected seats via POST /api/events/:id/hold and confirms booking via POST /api/events/:id/book', async () => {
    localStorage.setItem('tada_auth_token', 'fake-jwt');
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'user-1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
    );

    vi.mocked(eventsApi.fetchEventById).mockResolvedValue(mockEvent);
    vi.mocked(eventsApi.fetchEventSeats).mockResolvedValue(mockSeats);
    const holdExpiry = new Date(Date.now() + 300_000).toISOString();
    vi.mocked(eventsApi.holdSeatsApi).mockResolvedValue([
      { ...mockSeats[0], status: 'HELD', heldByUserId: 'user-1', holdExpiresAt: holdExpiry },
    ]);
    vi.mocked(eventsApi.bookTicketsApi).mockResolvedValue({
      id: 'booking-1',
      userId: 'user-1',
      eventId: 'evt-1',
      tickets: 1,
      totalPrice: 25,
      status: 'CONFIRMED',
      bookedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      event: mockEvent,
    });

    renderWithProviders(
      <Routes>
        <Route path="/events/:id/book" element={<EventBookingPage />} />
        <Route path="/events/:id/checkout" element={<CheckoutPage />} />
      </Routes>,
      { initialEntries: ['/events/evt-1/book'] },
    );

    // Select a showtime, then select Seat A1
    const showtimeText = await screen.findByText(/10:00 AM/i);
    await userEvent.click(showtimeText.closest('button')!);

    await screen.findByRole('button', { name: /Row A Seat 1 - Available/i });
    await userEvent.click(screen.getByRole('button', { name: /Row A Seat 1 - Available/i }));

    const proceedBtn = screen.getByRole('button', { name: /Hold & Checkout|Proceed to Checkout/i });
    await userEvent.click(proceedBtn);

    await waitFor(() => {
      expect(eventsApi.holdSeatsApi).toHaveBeenCalledWith('evt-1', ['seat-a1']);
    });

    const confirmBtn = await screen.findByRole('button', { name: /Confirm & Pay/i });
    await userEvent.click(confirmBtn);

    await waitFor(() => {
      expect(eventsApi.bookTicketsApi).toHaveBeenCalledWith('evt-1', ['seat-a1']);
    });

    expect(await screen.findByText(/Booking Confirmed/i)).toBeInTheDocument();
  });

  it('displays conflict error message when booking fails with 409', async () => {
    localStorage.setItem('tada_auth_token', 'fake-jwt');
    localStorage.setItem(
      'tada_auth_user',
      JSON.stringify({ id: 'user-1', name: 'Alice', email: 'alice@example.com', role: 'USER' }),
    );

    vi.mocked(eventsApi.fetchEventById).mockResolvedValue(mockEvent);
    vi.mocked(eventsApi.bookTicketsApi).mockRejectedValue(
      new ApiError(409, 'One or more selected seats are already booked'),
    );

    renderWithProviders(
      <Routes>
        <Route path="/events/:id/checkout" element={<CheckoutPage />} />
      </Routes>,
      {
        initialEntries: [
          {
            pathname: '/events/evt-1/checkout',
            state: {
              selectedSeats: ['seat-a1'],
              selectedSeatLabels: ['A1'],
              holdExpiresAt: new Date(Date.now() + 300_000).toISOString(),
              selectedTierName: null,
              selectedLanguage: 'English',
              selectedShowtime: { id: '1', time: '06:30 PM', period: 'Evening', format: 'IMAX' },
              selectedDateLabel: 'Sat 12 DEC',
              unitPrice: 25,
              totalPreview: '25.00',
            },
          } as never,
        ],
      },
    );

    const confirmBtn = await screen.findByRole('button', { name: /Confirm & Pay/i });
    await userEvent.click(confirmBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /One or more selected seats are already booked/i,
    );
  });

  it('disables booking controls when event is sold out or in the past', async () => {
    vi.mocked(eventsApi.fetchEventById).mockResolvedValue({
      ...mockEvent,
      category: 'CONCERT',
      dateTime: pastIso,
      seatsAvailable: 0,
    });

    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailPage />} />
      </Routes>,
      { initialEntries: ['/events/evt-1'] },
    );

    const cta = await screen.findByRole('button', { name: /Event Ended|Sold Out/i });
    expect(cta).toBeDisabled();
  });
});
