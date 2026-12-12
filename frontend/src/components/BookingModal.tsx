import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { bookTicketsApi, fetchEventSeats, holdSeatsApi } from '../api/events';
import { useAuth } from '../context/AuthContext';
import type { EventItem } from '../types/api';
import { TheaterSeatMap } from './TheaterSeatMap';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
}

export function BookingModal({ event, onClose }: BookingModalProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const showtimeId = event.showtimeSlots?.[0]?.id ?? '';

  const { data: seatsPayload } = useQuery({
    queryKey: ['events', 'seats', event.id, showtimeId],
    queryFn: () => fetchEventSeats(event.id, showtimeId),
    enabled: Boolean(showtimeId),
  });
  const seats = seatsPayload?.seats ?? [];

  const mutation = useMutation({
    mutationFn: async (seatIds: string[]) => {
      await holdSeatsApi(event.id, showtimeId, seatIds);
      return bookTicketsApi(event.id, showtimeId, seatIds);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      await queryClient.invalidateQueries({ queryKey: ['events', 'seats', event.id, showtimeId] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
      onClose();
    },
  });

  const handleToggleSeat = (seatId: string): void => {
    setValidationError(null);
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((id) => id !== seatId) : [...prev, seatId],
    );
  };

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (selectedSeats.length < 1) {
      setValidationError('Please select at least one seat.');
      return;
    }
    setValidationError(null);
    mutation.mutate(selectedSeats);
  };

  const totalPreview = selectedSeats
    .reduce((sum, seatId) => {
      const seat = seats.find((s) => s.id === seatId);
      return sum + Number(seat?.price ?? event.ticketPrice);
    }, 0)
    .toFixed(2);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <TheaterSeatMap
            totalSeats={event.totalSeats}
            seatsAvailable={event.seatsAvailable}
            ticketPrice={Number(event.ticketPrice)}
            seats={seats}
            currentUserId={user?.id}
            selectedSeats={selectedSeats}
            selectedTierName={null}
            onToggleSeat={(seatId) => handleToggleSeat(seatId)}
          />

          <div className="flex items-center justify-between rounded-lg border border-border bg-muted p-3 text-sm">
            <span className="text-muted-foreground">
              Total ({selectedSeats.length} seat{selectedSeats.length === 1 ? '' : 's'})
            </span>
            <span className="font-semibold text-foreground tabular-nums">${totalPreview}</span>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || event.seatsAvailable === 0 || selectedSeats.length === 0}
            >
              {mutation.isPending ? 'Booking...' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
