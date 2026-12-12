import { useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { z } from 'zod';
import { ApiError } from '../api/client';
import {
  addSeatsApi,
  createEventApi,
  deleteEventApi,
  fetchEvents,
  type CreateEventPayload,
} from '../api/events';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { getEventImageUrl } from '../lib/eventVisuals';

const FALLBACK_CATEGORIES = ['MOVIE', 'CONCERT', 'TECH', 'SPORTS', 'THEATRE', 'CONFERENCE'];

const createEventFormSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.string().trim().min(1, 'Category is required'),
  imageUrl: z.string().trim().optional(),
  dateTime: z.string().min(1, 'Date & time is required'),
  ticketPrice: z.coerce.number().nonnegative('Must be >= 0'),
  totalSeats: z.coerce.number().int().positive('Must be at least 1'),
  description: z.string().optional(),
});

type CreateEventFormValues = z.infer<typeof createEventFormSchema>;

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, number>>({});

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => fetchEvents(),
  });

  const existingCategories = useMemo(() => {
    const fromDb = Array.from(new Set(events.map((ev) => ev.category.trim().toUpperCase()))).filter(
      Boolean,
    );
    return fromDb.length > 0 ? fromDb : FALLBACK_CATEGORIES;
  }, [events]);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventFormSchema),
    defaultValues: {
      eventCode: '',
      name: '',
      venue: '',
      category: '',
      imageUrl: '',
      dateTime: '',
      description: '',
    },
  });

  const currentImageUrl = watch('imageUrl');

  const createMutation = useMutation({
    mutationFn: (payload: CreateEventPayload) => createEventApi(payload),
    onSuccess: async () => {
      reset();
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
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

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setActionError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    setActionError(null);
    try {
      const dataUrl = await compressImageFile(file);
      setValue('imageUrl', dataUrl, { shouldDirty: true, shouldValidate: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to process image');
    }
  };

  const onCreate = async (values: CreateEventFormValues): Promise<void> => {
    setActionError(null);
    const parsedDate = new Date(values.dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setActionError('Please enter a valid date and time.');
      return;
    }

    try {
      await createMutation.mutateAsync({
        eventCode: values.eventCode,
        name: values.name,
        venue: values.venue,
        category: values.category,
        dateTime: parsedDate.toISOString(),
        ticketPrice: values.ticketPrice,
        totalSeats: values.totalSeats,
        description: values.description?.trim() ? values.description.trim() : undefined,
        imageUrl: values.imageUrl?.trim() ? values.imageUrl.trim() : undefined,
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
          Create events, upload poster visuals, add capacity, or remove events.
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
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue placeholder="Select an existing category" />
                  </SelectTrigger>
                  <SelectContent>
                    {existingCategories.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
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
              Event Poster Image (upload or paste URL)
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                className="hidden"
                id="event-image-upload"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2"
              >
                <Upload className="h-4 w-4" />
                Upload Image
              </Button>
              <Input
                type="text"
                placeholder="Or paste /images/events/... or https://..."
                {...register('imageUrl')}
                className="min-w-[220px] flex-1"
              />
              {currentImageUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setValue('imageUrl', '');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>

            {currentImageUrl ? (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-2.5">
                <img
                  src={currentImageUrl}
                  alt="Event preview"
                  className="h-16 w-24 rounded-lg object-cover"
                />
                <span className="text-xs text-muted-foreground">
                  Poster preview ready for customer listing.
                </span>
              </div>
            ) : (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <ImagePlus className="h-3.5 w-3.5" />
                Optional — if left blank, a category poster visual will be used.
              </p>
            )}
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
            <div className="flex items-center gap-3">
              <img
                src={event.imageUrl || getEventImageUrl(event.category)}
                alt={event.name}
                className="h-12 w-16 shrink-0 rounded-lg object-cover"
              />
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-foreground">
                    {event.name}{' '}
                    <span className="font-mono text-xs text-muted-foreground">
                      ({event.eventCode})
                    </span>
                  </p>
                  <Badge variant="secondary" className="text-[10px]">
                    {event.category}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {event.seatsAvailable} / {event.totalSeats} seats · $
                  {Number(event.ticketPrice).toFixed(2)}
                </p>
              </div>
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
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleAddSeats(event.id)}
              >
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
