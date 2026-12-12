import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { bookTicketsApi } from '../api/events';
import type { EventItem } from '../types/api';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';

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
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Book Tickets — {event.name}</DialogTitle>
          <DialogDescription>
            {event.venue} · {event.seatsAvailable} seats left
          </DialogDescription>
        </DialogHeader>

        {(validationError || mutation.error) && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {validationError ??
              (mutation.error instanceof ApiError
                ? mutation.error.message
                : 'Booking failed. Please try again.')}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="ticket-count" className="block text-sm font-medium text-foreground">
              Number of tickets
            </label>
            <Input
              id="ticket-count"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={tickets}
              onChange={(e) => setTickets(Number(e.target.value))}
              className="mt-1.5"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-muted p-3 text-sm">
            <span className="text-muted-foreground">Total price</span>
            <span className="font-semibold text-foreground tabular-nums">${totalPreview}</span>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || event.seatsAvailable === 0}>
              {mutation.isPending ? 'Booking...' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
