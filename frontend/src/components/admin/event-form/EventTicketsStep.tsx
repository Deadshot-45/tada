import { Controller, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import type { SeatTier } from '../../../types/api';
import { Input } from '../../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import type { EventFormValues } from '../eventFormHelpers';
import { SeatTierBuilder } from '../SeatTierBuilder';

interface EventTicketsStepProps {
  control: Control<EventFormValues>;
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  isEditing: boolean;
  useSeatTiers: boolean;
  seatTiers: SeatTier[];
  onUseSeatTiersChange: (checked: boolean) => void;
  onSeatTiersChange: (tiers: SeatTier[]) => void;
}

export function EventTicketsStep({
  control,
  register,
  errors,
  isEditing,
  useSeatTiers,
  seatTiers,
  onUseSeatTiersChange,
  onSeatTiersChange,
}: EventTicketsStepProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <label className="block text-xs font-medium text-foreground">Seating Mode</label>
        <Controller
          control={control}
          name="seatingMode"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select seating mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SEAT_MAP">Seat Map (reserved seats)</SelectItem>
                <SelectItem value="TIER_ONLY">Tier Only (general tiers)</SelectItem>
              </SelectContent>
            </Select>
          )}
        />
      </div>

      <label
        htmlFor="use-seat-tiers"
        className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground sm:col-span-2"
      >
        <input
          id="use-seat-tiers"
          type="checkbox"
          checked={useSeatTiers}
          onChange={(e) => onUseSeatTiersChange(e.target.checked)}
          className="h-4 w-4 rounded border-border accent-primary"
        />
        Configure Theater / Hall Seating Tiers (e.g., Royal, Recliner)
      </label>

      {useSeatTiers ? (
        <SeatTierBuilder tiers={seatTiers} onChange={onSeatTiersChange} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="ticket-price" className="block text-xs font-medium text-foreground">
              Ticket Price ($)
            </label>
            <Input
              id="ticket-price"
              type="number"
              step="0.01"
              min={0}
              {...register('ticketPrice')}
            />
            {errors.ticketPrice && (
              <p className="text-xs text-destructive">{errors.ticketPrice.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="total-seats" className="block text-xs font-medium text-foreground">
              Total Seats per Session{' '}
              {isEditing && (
                <span className="text-muted-foreground">(use Add Seats to increase)</span>
              )}
            </label>
            <Input
              id="total-seats"
              type="number"
              min={1}
              disabled={isEditing}
              {...register('totalSeats')}
            />
            {errors.totalSeats && (
              <p className="text-xs text-destructive">{errors.totalSeats.message}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
