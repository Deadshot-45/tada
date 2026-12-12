import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError } from '../api/client';
import {
  addSeatsApi,
  createEventApi,
  deleteEventApi,
  fetchEvents,
  type CreateEventPayload,
} from '../api/events';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';

const createEventFormSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.string().trim().min(1, 'Category is required'),
  dateTime: z.string().min(1, 'Date & time is required'),
  ticketPrice: z.coerce.number().nonnegative('Must be >= 0'),
  totalSeats: z.coerce.number().int().positive('Must be at least 1'),
  description: z.string().optional(),
});

type CreateEventFormValues = z.infer<typeof createEventFormSchema>;

export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, number>>({});

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventFormSchema),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateEventPayload) => createEventApi(payload),
    onSuccess: async () => {
      reset();
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEventApi(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => addSeatsApi(id, seats),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const onCreate = async (values: CreateEventFormValues): Promise<void> => {
    setActionError(null);
    try {
      await createMutation.mutateAsync({
        ...values,
        dateTime: new Date(values.dateTime).toISOString(),
      });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to create event');
    }
  };

  const handleAddSeats = async (eventId: string): Promise<void> => {
    const seats = seatsToAdd[eventId] ?? 0;
    if (!Number.isInteger(seats) || seats < 1) {
      setActionError('Seats to add must be a positive integer.');
      return;
    }
    setActionError(null);
    try {
      await addSeatsMutation.mutateAsync({ id: eventId, seats });
      setSeatsToAdd((prev) => ({ ...prev, [eventId]: 0 }));
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to add seats');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Admin — Event Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Create events, add capacity, or remove events.
        </p>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {actionError}
        </div>
      )}

      <Card className="p-6 shadow-sm">
        <form onSubmit={handleSubmit(onCreate)} className="grid gap-4 sm:grid-cols-2">
          <h2 className="font-display text-lg font-semibold text-foreground sm:col-span-2">
            Create New Event
          </h2>

          <div>
            <label className="block text-xs font-medium text-foreground">Event Code</label>
            <Input
              type="text"
              placeholder="CONF-2027"
              {...register('eventCode')}
              className="mt-1"
            />
            {errors.eventCode && (
              <p className="mt-1 text-xs text-destructive">{errors.eventCode.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">Name</label>
            <Input type="text" {...register('name')} className="mt-1" />
            {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">Venue</label>
            <Input type="text" {...register('venue')} className="mt-1" />
            {errors.venue && (
              <p className="mt-1 text-xs text-destructive">{errors.venue.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">Category</label>
            <Input type="text" placeholder="TECH" {...register('category')} className="mt-1" />
            {errors.category && (
              <p className="mt-1 text-xs text-destructive">{errors.category.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">Date &amp; Time</label>
            <Input type="datetime-local" {...register('dateTime')} className="mt-1" />
            {errors.dateTime && (
              <p className="mt-1 text-xs text-destructive">{errors.dateTime.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-foreground">Price ($)</label>
              <Input
                type="number"
                step="0.01"
                min={0}
                {...register('ticketPrice')}
                className="mt-1"
              />
              {errors.ticketPrice && (
                <p className="mt-1 text-xs text-destructive">{errors.ticketPrice.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground">Total Seats</label>
              <Input type="number" min={1} {...register('totalSeats')} className="mt-1" />
              {errors.totalSeats && (
                <p className="mt-1 text-xs text-destructive">{errors.totalSeats.message}</p>
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-foreground">
              Description (optional)
            </label>
            <Input type="text" {...register('description')} className="mt-1" />
          </div>

          <div className="sm:col-span-2">
            <Button type="submit" disabled={isSubmitting || createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create Event'}
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-foreground">Existing Events</h2>
        {isLoading && <p className="text-sm text-muted-foreground">Loading events...</p>}
        {events.map((event) => (
          <Card
            key={event.id}
            className="flex flex-wrap items-center justify-between gap-4 p-4 shadow-sm"
          >
            <div>
              <p className="font-semibold text-foreground">
                {event.name}{' '}
                <span className="font-mono text-xs text-muted-foreground">({event.eventCode})</span>
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {event.seatsAvailable} / {event.totalSeats} seats · $
                {Number(event.ticketPrice).toFixed(2)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={1}
                placeholder="+Seats"
                value={seatsToAdd[event.id] || ''}
                onChange={(e) =>
                  setSeatsToAdd((prev) => ({ ...prev, [event.id]: Number(e.target.value) }))
                }
                className="w-24"
              />
              <Button type="button" variant="outline" size="sm" onClick={() => handleAddSeats(event.id)}>
                Add Seats
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => deleteMutation.mutate(event.id)}
                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
