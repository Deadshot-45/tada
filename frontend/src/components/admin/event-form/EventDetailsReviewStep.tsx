import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { EventImageInput } from '../../../api/events';
import type { SeatTier } from '../../../types/api';
import { EventImagesBuilder } from '../EventImagesBuilder';
import type { EventFormValues } from '../eventFormHelpers';

interface EventDetailsReviewStepProps {
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  values: EventFormValues;
  descriptionLength: number;
  sessionCount: number;
  useSeatTiers: boolean;
  seatTiers: SeatTier[];
  eventImages: EventImageInput[];
  onImagesChange: (images: EventImageInput[]) => void;
  onImageError: (msg: string) => void;
}

export function EventDetailsReviewStep({
  register,
  errors,
  values,
  descriptionLength,
  sessionCount,
  useSeatTiers,
  seatTiers,
  eventImages,
  onImagesChange,
  onImageError,
}: EventDetailsReviewStepProps) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <EventImagesBuilder
        images={eventImages}
        onChange={onImagesChange}
        onError={onImageError}
      />

      <div className="space-y-1.5 sm:col-span-2">
        <div className="flex items-center justify-between">
          <label htmlFor="event-description" className="block text-xs font-medium text-foreground">
            Description (optional)
          </label>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {descriptionLength} / 1000
          </span>
        </div>
        <textarea
          id="event-description"
          rows={3}
          maxLength={1000}
          {...register('description')}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="Event summary, highlights, or screening notes..."
        />
        {errors.description && (
          <p className="text-xs text-destructive">{errors.description.message}</p>
        )}
      </div>

      {/* Confirmation Summary */}
      <section
        aria-label="Review event summary"
        className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2"
      >
        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Confirm Details
        </p>
        <dl className="grid gap-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Event</dt>
            <dd className="font-medium text-foreground">
              {values.name || '—'} ({values.category || '—'})
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Venue &amp; Address</dt>
            <dd className="font-medium text-foreground">
              {values.venue || '—'}
              {values.venueAddress ? ` — ${values.venueAddress}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Schedule</dt>
            <dd className="font-mono tabular-nums text-foreground">
              {values.dateTime || '—'}
              {sessionCount > 0 ? ` · ${sessionCount} session(s)` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Tickets &amp; Seating</dt>
            <dd className="font-mono tabular-nums text-foreground">
              {values.seatingMode} ·{' '}
              {useSeatTiers
                ? `${seatTiers.length} tier(s)`
                : `$${Number(values.ticketPrice || 0).toFixed(2)} · ${values.totalSeats} seats`}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Images</dt>
            <dd className="font-mono tabular-nums text-foreground">
              {eventImages.length} attached
            </dd>
          </div>
          {values.googleMapsUrl && (
            <div>
              <dt className="text-muted-foreground">Google Maps</dt>
              <dd className="truncate text-foreground">{values.googleMapsUrl}</dd>
            </div>
          )}
        </dl>
      </section>
    </div>
  );
}
