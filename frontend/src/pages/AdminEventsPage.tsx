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
        <h1 className="text-2xl font-bold text-slate-900">Admin — Event Management</h1>
        <p className="text-sm text-slate-600">Create events, add capacity, or remove events.</p>
      </div>

      {actionError && (
        <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onCreate)}
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2"
      >
        <h2 className="text-lg font-semibold text-slate-900 sm:col-span-2">Create New Event</h2>

        <div>
          <label className="block text-xs font-medium text-slate-700">Event Code</label>
          <input
            type="text"
            placeholder="CONF-2027"
            {...register('eventCode')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.eventCode && (
            <p className="mt-1 text-xs text-red-600">{errors.eventCode.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Name</label>
          <input
            type="text"
            {...register('name')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Venue</label>
          <input
            type="text"
            {...register('venue')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.venue && <p className="mt-1 text-xs text-red-600">{errors.venue.message}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Category</label>
          <input
            type="text"
            placeholder="TECH"
            {...register('category')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.category && (
            <p className="mt-1 text-xs text-red-600">{errors.category.message}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Date & Time</label>
          <input
            type="datetime-local"
            {...register('dateTime')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.dateTime && (
            <p className="mt-1 text-xs text-red-600">{errors.dateTime.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Price ($)</label>
            <input
              type="number"
              step="0.01"
              min={0}
              {...register('ticketPrice')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.ticketPrice && (
              <p className="mt-1 text-xs text-red-600">{errors.ticketPrice.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Total Seats</label>
            <input
              type="number"
              min={1}
              {...register('totalSeats')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.totalSeats && (
              <p className="mt-1 text-xs text-red-600">{errors.totalSeats.message}</p>
            )}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700">Description (optional)</label>
          <input
            type="text"
            {...register('description')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={isSubmitting || createMutation.isPending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Creating...' : 'Create Event'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Existing Events</h2>
        {isLoading && <p className="text-sm text-slate-600">Loading events...</p>}
        {events.map((event) => (
          <div
            key={event.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div>
              <p className="font-semibold text-slate-900">
                {event.name}{' '}
                <span className="font-mono text-xs text-slate-500">({event.eventCode})</span>
              </p>
              <p className="text-xs text-slate-600">
                {event.seatsAvailable} / {event.totalSeats} seats · $
                {Number(event.ticketPrice).toFixed(2)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                placeholder="+Seats"
                value={seatsToAdd[event.id] || ''}
                onChange={(e) =>
                  setSeatsToAdd((prev) => ({ ...prev, [event.id]: Number(e.target.value) }))
                }
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => handleAddSeats(event.id)}
                className="rounded-lg border border-indigo-300 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
              >
                Add Seats
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(event.id)}
                className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
