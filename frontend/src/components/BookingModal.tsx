import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { bookTicketsApi } from '../api/events';
import type { EventItem } from '../types/api';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
}

export function BookingModal({ event, onClose }: BookingModalProps) {
  const queryClient = useQueryClient();
  const [tickets, setTickets] = useState<number>(1);
  const [validationError, setValidationError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (count: number) => bookTicketsApi(event.id, count),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
      onClose();
    },
  });

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!Number.isInteger(tickets) || tickets < 1) {
      setValidationError('Enter a whole number of tickets (at least 1).');
      return;
    }
    if (tickets > event.seatsAvailable) {
      setValidationError(`Only ${event.seatsAvailable} seats available.`);
      return;
    }
    setValidationError(null);
    mutation.mutate(tickets);
  };

  const price = Number(event.ticketPrice);
  const totalPreview = Number.isFinite(price * tickets) ? (price * tickets).toFixed(2) : '0.00';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 id="booking-modal-title" className="text-lg font-semibold text-slate-900">
              Book Tickets — {event.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {event.venue} · {event.seatsAvailable} seats left
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {(validationError || mutation.error) && (
          <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {validationError ??
              (mutation.error instanceof ApiError
                ? mutation.error.message
                : 'Booking failed. Please try again.')}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="ticket-count" className="block text-sm font-medium text-slate-700">
              Number of tickets
            </label>
            <input
              id="ticket-count"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={tickets}
              onChange={(e) => setTickets(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-sm">
            <span className="text-slate-600">Total price</span>
            <span className="font-semibold text-slate-900">${totalPreview}</span>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending || event.seatsAvailable === 0}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {mutation.isPending ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
