import { Controller, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { Input } from '../../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import type { EventFormValues } from '../eventFormHelpers';

interface EventBasicVenueStepProps {
  control: Control<EventFormValues>;
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  existingCategories: string[];
}

export function EventBasicVenueStep({
  control,
  register,
  errors,
  existingCategories,
}: EventBasicVenueStepProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label htmlFor="event-code" className="block text-xs font-medium text-foreground">
          Event Code <span className="text-muted-foreground">(optional, auto-generated)</span>
        </label>
        <Input
          id="event-code"
          type="text"
          maxLength={50}
          placeholder="Auto-generated if blank"
          {...register('eventCode')}
        />
        {errors.eventCode && <p className="text-xs text-destructive">{errors.eventCode.message}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="event-name" className="block text-xs font-medium text-foreground">
          Event Name
        </label>
        <Input id="event-name" type="text" maxLength={150} {...register('name')} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="event-venue" className="block text-xs font-medium text-foreground">
          Venue Name
        </label>
        <Input id="event-venue" type="text" maxLength={150} {...register('venue')} />
        {errors.venue && <p className="text-xs text-destructive">{errors.venue.message}</p>}
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-foreground">Category</label>
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a category" />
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
        {errors.category && <p className="text-xs text-destructive">{errors.category.message}</p>}
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <label htmlFor="event-venue-address" className="block text-xs font-medium text-foreground">
          Full Address
        </label>
        <Input
          id="event-venue-address"
          type="text"
          maxLength={300}
          placeholder="Street address, area, city, state, postal code"
          {...register('venueAddress')}
        />
        {errors.venueAddress && (
          <p className="text-xs text-destructive">{errors.venueAddress.message}</p>
        )}
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <label htmlFor="event-google-maps-url" className="block text-xs font-medium text-foreground">
          Google Maps URL <span className="text-muted-foreground">(optional)</span>
        </label>
        <Input
          id="event-google-maps-url"
          type="url"
          maxLength={500}
          placeholder="https://maps.google.com/... or https://maps.app.goo.gl/..."
          {...register('googleMapsUrl')}
        />
        {errors.googleMapsUrl && (
          <p className="text-xs text-destructive">{errors.googleMapsUrl.message}</p>
        )}
      </div>
    </div>
  );
}
