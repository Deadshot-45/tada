import { useState } from 'react';
import { Controller, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { format } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import { Button } from '../../ui/button';
import { Calendar } from '../../ui/calendar';
import { Input } from '../../ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover';
import type { EventFormValues } from '../eventFormHelpers';
import {
  ShowtimesBuilder,
  type ScheduleGenerationResult,
  type ScheduleSlotInput,
} from '../ShowtimesBuilder';

interface EventScheduleStepProps {
  control: Control<EventFormValues>;
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  scheduleStartDate: string;
  scheduleEndDate: string;
  repeatDaily: boolean;
  scheduleSlots: ScheduleSlotInput[];
  schedulePreview: ScheduleGenerationResult;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onRepeatDailyChange: (value: boolean) => void;
  onSlotsChange: (slots: ScheduleSlotInput[]) => void;
}

export function EventScheduleStep({
  control,
  register,
  errors,
  scheduleStartDate,
  scheduleEndDate,
  repeatDaily,
  scheduleSlots,
  schedulePreview,
  onStartDateChange,
  onEndDateChange,
  onRepeatDailyChange,
  onSlotsChange,
}: EventScheduleStepProps) {
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <label className="block text-xs font-medium text-foreground">Primary Date &amp; Time</label>
        <Controller
          control={control}
          name="dateTime"
          render={({ field }) => {
            const parsed = field.value ? new Date(field.value) : undefined;
            const validDate = parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;
            const timePart = field.value?.includes('T')
              ? field.value.split('T')[1].slice(0, 5)
              : '19:00';
            const updateDateTime = (nextDate: Date | undefined, nextTime: string): void => {
              if (!nextDate) {
                field.onChange('');
                return;
              }
              field.onChange(`${nextDate.toLocaleDateString('en-CA')}T${nextTime || '19:00'}`);
            };
            return (
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-full justify-start gap-2 font-normal"
                  >
                    <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="truncate font-mono tabular-nums">
                      {validDate
                        ? `${format(validDate, 'MMM d, yyyy')} · ${timePart}`
                        : 'Select date & time'}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="p-0">
                  <Calendar
                    mode="single"
                    selected={validDate}
                    showTime
                    timeValue={timePart}
                    onSelect={(date) => updateDateTime(date, timePart)}
                    onTimeChange={(time) => updateDateTime(validDate ?? new Date(), time)}
                  />
                </PopoverContent>
              </Popover>
            );
          }}
        />
        {errors.dateTime && <p className="text-xs text-destructive">{errors.dateTime.message}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="release-date" className="block text-xs font-medium text-foreground">
          Release Date <span className="text-muted-foreground">(optional, movies)</span>
        </label>
        <Input id="release-date" type="date" {...register('releaseDate')} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="duration-minutes" className="block text-xs font-medium text-foreground">
          Duration (minutes) <span className="text-muted-foreground">(optional, max 1000)</span>
        </label>
        <Input
          id="duration-minutes"
          type="number"
          min={1}
          max={1000}
          placeholder="e.g. 165"
          {...register('durationMinutes')}
        />
        {errors.durationMinutes && (
          <p className="text-xs text-destructive">{errors.durationMinutes.message}</p>
        )}
      </div>

      <ShowtimesBuilder
        startDate={scheduleStartDate}
        endDate={scheduleEndDate}
        repeatDaily={repeatDaily}
        slots={scheduleSlots}
        onStartDateChange={onStartDateChange}
        onEndDateChange={onEndDateChange}
        onRepeatDailyChange={onRepeatDailyChange}
        onSlotsChange={onSlotsChange}
        preview={schedulePreview}
      />
    </div>
  );
}
