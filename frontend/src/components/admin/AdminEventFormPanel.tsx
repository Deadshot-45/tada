import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { ApiError } from '../../api/client';
import {
  createEventApi,
  updateEventApi,
  type CreateEventPayload,
  type EventImageInput,
  type UpdateEventPayload,
} from '../../api/events';
import { isMovieEvent } from '../../lib/eventVisuals';
import type { EventItem, SeatTier, SeatingMode } from '../../types/api';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { EventBasicVenueStep } from './event-form/EventBasicVenueStep';
import { EventDetailsReviewStep } from './event-form/EventDetailsReviewStep';
import { EventFormStepper } from './event-form/EventFormStepper';
import { EventScheduleStep } from './event-form/EventScheduleStep';
import { EventTicketsStep } from './event-form/EventTicketsStep';
import {
  DEFAULT_SCHEDULE_SLOTS,
  DEFAULT_SEAT_TIERS,
  eventFormSchema,
  toLocalDateInput,
  toLocalDateTimeInput,
  toLocalTimeInput,
  type EventFormValues,
} from './eventFormHelpers';
import { generateScheduleSessions, type ScheduleSlotInput } from './ShowtimesBuilder';

interface AdminEventFormPanelProps {
  editingEvent: EventItem | null;
  existingCategories: string[];
  onCancelEdit: () => void;
  onFeedback: (type: 'error' | 'success', message: string) => void;
}

const EMPTY_FORM_VALUES: EventFormValues = {
  eventCode: '',
  name: '',
  venue: '',
  venueAddress: '',
  googleMapsUrl: '',
  category: '',
  dateTime: '',
  releaseDate: '',
  durationMinutes: '',
  seatingMode: 'SEAT_MAP',
  ticketPrice: 0,
  totalSeats: 50,
  description: '',
};

const STEP_FIELDS: Record<number, Array<keyof EventFormValues>> = {
  1: ['eventCode', 'name', 'venue', 'category', 'venueAddress', 'googleMapsUrl'],
  2: ['dateTime', 'durationMinutes'],
  3: ['seatingMode', 'ticketPrice', 'totalSeats'],
  4: ['description'],
};

export function AdminEventFormPanel({
  editingEvent,
  existingCategories,
  onCancelEdit,
  onFeedback,
}: AdminEventFormPanelProps) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [useSeatTiers, setUseSeatTiers] = useState(false);
  const [seatTiers, setSeatTiers] = useState<SeatTier[]>(DEFAULT_SEAT_TIERS);
  const [scheduleStartDate, setScheduleStartDate] = useState('');
  const [scheduleEndDate, setScheduleEndDate] = useState('');
  const [repeatDaily, setRepeatDaily] = useState(false);
  const [scheduleSlots, setScheduleSlots] = useState<ScheduleSlotInput[]>(DEFAULT_SCHEDULE_SLOTS);
  const [scheduleDirty, setScheduleDirty] = useState(false);
  const [eventImages, setEventImages] = useState<EventImageInput[]>([]);

  const schedulePreview = useMemo(
    () =>
      generateScheduleSessions({
        startDate: scheduleStartDate,
        endDate: scheduleEndDate,
        repeatDaily,
        slots: scheduleSlots,
      }),
    [scheduleStartDate, scheduleEndDate, repeatDaily, scheduleSlots],
  );

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    trigger,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: EMPTY_FORM_VALUES,
  });

  const allValues = watch();
  const isMovie = isMovieEvent(allValues.category ?? '');

  const resetLocalState = (): void => {
    setStep(1);
    reset(EMPTY_FORM_VALUES);
    setEventImages([]);
    setSeatTiers(DEFAULT_SEAT_TIERS);
    setScheduleStartDate('');
    setScheduleEndDate('');
    setRepeatDaily(false);
    setScheduleSlots(DEFAULT_SCHEDULE_SLOTS);
    setScheduleDirty(false);
    setUseSeatTiers(false);
  };

  useEffect(() => {
    if (!editingEvent) {
      resetLocalState();
      return;
    }

    setStep(1);
    setScheduleDirty(false);
    reset({
      eventCode: editingEvent.eventCode,
      name: editingEvent.name,
      venue: editingEvent.venue,
      venueAddress: editingEvent.venueAddress ?? editingEvent.venue,
      googleMapsUrl: editingEvent.googleMapsUrl ?? '',
      category: editingEvent.category.toUpperCase(),
      dateTime: toLocalDateTimeInput(editingEvent.dateTime),
      releaseDate: toLocalDateInput(editingEvent.releaseDate),
      durationMinutes: editingEvent.durationMinutes ?? '',
      seatingMode: (editingEvent.seatingMode ?? 'SEAT_MAP') as SeatingMode,
      ticketPrice: Number(editingEvent.ticketPrice),
      totalSeats: editingEvent.totalSeats,
      description: editingEvent.description ?? '',
    });

    setEventImages((editingEvent.images ?? []).map((img) => ({ url: img.url, isCover: img.isCover })));
    if (editingEvent.seatTiers && editingEvent.seatTiers.length > 0) {
      setUseSeatTiers(true);
      setSeatTiers(editingEvent.seatTiers);
    } else {
      setUseSeatTiers(false);
      setSeatTiers(DEFAULT_SEAT_TIERS);
    }

    const existingSlots = editingEvent.showtimeSlots ?? [];
    if (existingSlots.length > 0) {
      const sorted = [...existingSlots].sort((a, b) => a.dateTime.localeCompare(b.dateTime));
      const firstDate = toLocalDateInput(editingEvent.startDate ?? sorted[0].dateTime);
      const lastDate = toLocalDateInput(
        editingEvent.endDate ?? sorted[sorted.length - 1].dateTime,
      );
      setScheduleStartDate(firstDate);
      setScheduleEndDate(lastDate);
      setRepeatDaily(firstDate !== lastDate);

      const seenTemplates = new Set<string>();
      const templates: ScheduleSlotInput[] = [];
      for (const slot of sorted) {
        const startTime = toLocalTimeInput(slot.dateTime);
        const endTime = toLocalTimeInput(slot.endsAt);
        const label = slot.label ?? '';
        const key = `${startTime}|${endTime}|${label}`;
        if (!seenTemplates.has(key)) {
          seenTemplates.add(key);
          templates.push({ id: slot.id, startTime, endTime, label });
        }
      }
      setScheduleSlots(templates.length > 0 ? templates : DEFAULT_SCHEDULE_SLOTS);
    } else {
      setScheduleStartDate(toLocalDateInput(editingEvent.startDate ?? editingEvent.dateTime));
      setScheduleEndDate(toLocalDateInput(editingEvent.endDate ?? editingEvent.dateTime));
      setRepeatDaily(false);
      setScheduleSlots([
        {
          id: `slot-${editingEvent.id}`,
          startTime: toLocalTimeInput(editingEvent.dateTime) || '19:00',
          endTime: '',
          label: '',
        },
      ]);
    }
  }, [editingEvent, reset]);

  useEffect(() => {
    if (!editingEvent) setUseSeatTiers(isMovie);
  }, [isMovie, editingEvent]);

  useEffect(() => {
    if (editingEvent && !scheduleDirty) return;
    const first = schedulePreview.sessions[0];
    if (first) {
      setValue('dateTime', toLocalDateTimeInput(first.dateTime), { shouldValidate: true });
    }
  }, [schedulePreview.sessions, setValue, editingEvent, scheduleDirty]);

  useEffect(() => {
    if (!useSeatTiers || seatTiers.length === 0 || editingEvent) return;
    const total = seatTiers.reduce((sum, tier) => sum + Math.max(0, tier.seats), 0);
    const minPrice = Math.min(...seatTiers.map((tier) => Math.max(0, tier.price)));
    setValue('totalSeats', total > 0 ? total : 1);
    setValue('ticketPrice', Number.isFinite(minPrice) ? minPrice : 0);
  }, [useSeatTiers, seatTiers, setValue, editingEvent]);

  const createMutation = useMutation({
    mutationFn: (payload: CreateEventPayload) => createEventApi(payload),
    onSuccess: async (created) => {
      resetLocalState();
      onFeedback('success', `Created "${created.name}".`);
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateEventPayload }) =>
      updateEventApi(id, payload),
    onSuccess: async (updated) => {
      onCancelEdit();
      resetLocalState();
      onFeedback('success', `Updated "${updated.name}".`);
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const handleNext = async (): Promise<void> => {
    const valid = await trigger(STEP_FIELDS[step]);
    if (!valid) return;
    if (step === 2 && schedulePreview.errors.length > 0) {
      onFeedback('error', schedulePreview.errors[0]);
      return;
    }
    setStep((prev) => Math.min(4, prev + 1));
  };

  const onSubmit = async (values: EventFormValues): Promise<void> => {
    const parsedDate = new Date(values.dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      onFeedback('error', 'Please enter a valid date and time.');
      setStep(2);
      return;
    }
    const includeSchedule = !editingEvent || scheduleDirty;
    if (includeSchedule && schedulePreview.errors.length > 0) {
      onFeedback('error', schedulePreview.errors[0]);
      setStep(2);
      return;
    }

    const parsedReleaseDate = values.releaseDate
      ? new Date(`${values.releaseDate}T00:00:00`)
      : undefined;
    const durationNumber =
      typeof values.durationMinutes === 'number' ? values.durationMinutes : undefined;
    const validTiers = useSeatTiers
      ? seatTiers.filter((t) => t.name.trim().length > 0 && t.seats > 0)
      : undefined;
    const generatedShowtimeSlots = includeSchedule
      ? schedulePreview.sessions.map((session) => ({
          dateTime: session.dateTime,
          ...(session.endsAt ? { endsAt: session.endsAt } : {}),
          ...(session.label ? { label: session.label } : {}),
        }))
      : [];
    const parsedStartDate =
      includeSchedule && scheduleStartDate
        ? new Date(`${scheduleStartDate}T00:00:00.000Z`)
        : undefined;
    const parsedEndDate =
      includeSchedule && scheduleEndDate
        ? new Date(`${scheduleEndDate}T23:59:59.999Z`)
        : parsedStartDate;

    const sharedFields = {
      ...(values.eventCode?.trim() ? { eventCode: values.eventCode.trim() } : {}),
      name: values.name,
      venue: values.venue,
      venueAddress: values.venueAddress.trim(),
      googleMapsUrl: values.googleMapsUrl?.trim() || '',
      category: values.category,
      dateTime: includeSchedule
        ? (generatedShowtimeSlots[0]?.dateTime ?? parsedDate.toISOString())
        : editingEvent!.dateTime,
      ...(parsedStartDate && !Number.isNaN(parsedStartDate.getTime())
        ? { startDate: parsedStartDate.toISOString() }
        : {}),
      ...(parsedEndDate && !Number.isNaN(parsedEndDate.getTime())
        ? { endDate: parsedEndDate.toISOString() }
        : {}),
      ...(parsedReleaseDate && !Number.isNaN(parsedReleaseDate.getTime())
        ? { releaseDate: parsedReleaseDate.toISOString() }
        : {}),
      ...(durationNumber ? { durationMinutes: durationNumber } : {}),
      ticketPrice: values.ticketPrice,
      seatingMode: values.seatingMode,
      ...(validTiers && validTiers.length > 0 ? { seatTiers: validTiers } : {}),
      ...(includeSchedule && generatedShowtimeSlots.length > 0
        ? { showtimeSlots: generatedShowtimeSlots }
        : {}),
      ...(eventImages.length > 0 ? { images: eventImages } : {}),
      ...(values.description?.trim() ? { description: values.description.trim() } : {}),
    };

    try {
      if (editingEvent) {
        await updateMutation.mutateAsync({ id: editingEvent.id, payload: sharedFields });
      } else {
        await createMutation.mutateAsync({ ...sharedFields, totalSeats: values.totalSeats });
      }
    } catch (err) {
      onFeedback(
        'error',
        err instanceof ApiError
          ? err.message
          : editingEvent
            ? 'Failed to update event'
            : 'Failed to create event',
      );
    }
  };

  const isMutating = isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <Card className="p-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {editingEvent ? `Edit Event: ${editingEvent.name}` : 'Create New Event'}
            </h2>
            <p className="text-xs text-muted-foreground">
              Step {step} of 4 — complete each stage and confirm before publishing.
            </p>
          </div>
          {editingEvent && (
            <Button type="button" variant="outline" size="sm" onClick={onCancelEdit}>
              Cancel Edit
            </Button>
          )}
        </div>

        <EventFormStepper currentStep={step} onSelectStep={setStep} />

        {step === 1 && (
          <EventBasicVenueStep
            control={control}
            register={register}
            errors={errors}
            existingCategories={existingCategories}
          />
        )}

        {step === 2 && (
          <EventScheduleStep
            control={control}
            register={register}
            errors={errors}
            scheduleStartDate={scheduleStartDate}
            scheduleEndDate={scheduleEndDate}
            repeatDaily={repeatDaily}
            scheduleSlots={scheduleSlots}
            schedulePreview={schedulePreview}
            onStartDateChange={(value) => {
              setScheduleDirty(true);
              setScheduleStartDate(value);
              if (value && (!scheduleEndDate || scheduleEndDate < value)) {
                setScheduleEndDate(value);
              }
            }}
            onEndDateChange={(value) => {
              setScheduleDirty(true);
              setScheduleEndDate(value);
            }}
            onRepeatDailyChange={(value) => {
              setScheduleDirty(true);
              setRepeatDaily(value);
            }}
            onSlotsChange={(value) => {
              setScheduleDirty(true);
              setScheduleSlots(value);
            }}
          />
        )}

        {step === 3 && (
          <EventTicketsStep
            control={control}
            register={register}
            errors={errors}
            isEditing={Boolean(editingEvent)}
            useSeatTiers={useSeatTiers}
            seatTiers={seatTiers}
            onUseSeatTiersChange={setUseSeatTiers}
            onSeatTiersChange={setSeatTiers}
          />
        )}

        {step === 4 && (
          <EventDetailsReviewStep
            register={register}
            errors={errors}
            values={allValues}
            descriptionLength={(allValues.description ?? '').length}
            sessionCount={schedulePreview.sessions.length}
            useSeatTiers={useSeatTiers}
            seatTiers={seatTiers}
            eventImages={eventImages}
            onImagesChange={setEventImages}
            onImageError={(msg) => onFeedback('error', msg)}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={step === 1 || isMutating}
            onClick={() => setStep((prev) => Math.max(1, prev - 1))}
            className="gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Back
          </Button>

          {step < 4 ? (
            <Button type="button" onClick={() => void handleNext()} className="gap-1.5">
              Next
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Button>
          ) : (
            <Button type="submit" disabled={isMutating} className="gap-1.5">
              <Check className="h-4 w-4" strokeWidth={1.75} />
              {editingEvent
                ? updateMutation.isPending
                  ? 'Saving...'
                  : 'Save Changes'
                : createMutation.isPending
                  ? 'Creating...'
                  : 'Confirm & Create Event'}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
