import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { z } from "zod";
import { ApiError } from "../api/client";
import {
  addSeatsApi,
  createEventApi,
  deleteEventApi,
  fetchEvents,
  type CreateEventPayload,
  type EventImageInput,
} from "../api/events";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Calendar } from "../components/ui/calendar";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { EventImagesBuilder } from "../components/admin/EventImagesBuilder";
import { SeatTierBuilder } from "../components/admin/SeatTierBuilder";
import { ShowtimesBuilder } from "../components/admin/ShowtimesBuilder";
import { getEventImageUrl, isMovieEvent } from "../lib/eventVisuals";
import type { EventShowtime, SeatTier } from "../types/api";
import { AdminEventsSkeleton } from "./AdminEventsSkeleton";

const DEFAULT_SEAT_TIERS: SeatTier[] = [
  { name: "Royal", seats: 10, price: 18 },
  { name: "Recliner", seats: 50, price: 35 },
];

const DEFAULT_SHOWTIMES: EventShowtime[] = [
  { id: "10am", time: "10:00 AM", format: "2D" },
  { id: "2pm", time: "02:00 PM", format: "3D" },
  { id: "6pm", time: "06:30 PM", format: "3D" },
];

const FALLBACK_CATEGORIES = [
  "MOVIE",
  "CONCERT",
  "TECH",
  "SPORTS",
  "THEATRE",
  "CONFERENCE",
];

const createEventFormSchema = z.object({
  eventCode: z.string().trim().optional(),
  name: z.string().trim().min(1, "Name is required"),
  venue: z.string().trim().min(1, "Venue is required"),
  category: z.string().trim().min(1, "Category is required"),
  dateTime: z.string().min(1, "Date & time is required"),
  ticketPrice: z.coerce.number().nonnegative("Must be >= 0"),
  totalSeats: z.coerce.number().int().positive("Must be at least 1"),
  description: z.string().optional(),
});

type CreateEventFormValues = z.infer<typeof createEventFormSchema>;

export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, number>>({});
  const [useSeatTiers, setUseSeatTiers] = useState(false);
  const [seatTiers, setSeatTiers] = useState<SeatTier[]>(DEFAULT_SEAT_TIERS);
  const [showtimes, setShowtimes] =
    useState<EventShowtime[]>(DEFAULT_SHOWTIMES);
  const [eventImages, setEventImages] = useState<EventImageInput[]>([]);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["events"],
    queryFn: () => fetchEvents(),
  });

  const existingCategories = useMemo(() => {
    const fromDb = Array.from(
      new Set(events.map((ev) => ev.category.trim().toUpperCase())),
    ).filter(Boolean);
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
      eventCode: "",
      name: "",
      venue: "",
      category: "",
      dateTime: "",
      description: "",
    },
  });

  const selectedCategory = watch("category");

  useEffect(() => {
    setUseSeatTiers(isMovieEvent(selectedCategory ?? ""));
  }, [selectedCategory]);

  useEffect(() => {
    if (!useSeatTiers || seatTiers.length === 0) return;
    const total = seatTiers.reduce(
      (sum, tier) => sum + Math.max(0, tier.seats),
      0,
    );
    const minPrice = Math.min(
      ...seatTiers.map((tier) => Math.max(0, tier.price)),
    );
    setValue("totalSeats", total > 0 ? total : 1);
    setValue("ticketPrice", Number.isFinite(minPrice) ? minPrice : 0);
  }, [useSeatTiers, seatTiers, setValue]);

  const createMutation = useMutation({
    mutationFn: (payload: CreateEventPayload) => createEventApi(payload),
    onSuccess: async () => {
      reset();
      setEventImages([]);
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEventApi(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) =>
      addSeatsApi(id, seats),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const onCreate = async (values: CreateEventFormValues): Promise<void> => {
    setActionError(null);
    const parsedDate = new Date(values.dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setActionError("Please enter a valid date and time.");
      return;
    }

    try {
      const validTiers = useSeatTiers
        ? seatTiers.filter((t) => t.name.trim().length > 0 && t.seats > 0)
        : undefined;

      const validShowtimes = useSeatTiers
        ? showtimes.filter((s) => s.time.trim().length > 0)
        : undefined;

      await createMutation.mutateAsync({
        ...(values.eventCode?.trim()
          ? { eventCode: values.eventCode.trim() }
          : {}),
        name: values.name,
        venue: values.venue,
        category: values.category,
        dateTime: parsedDate.toISOString(),
        ticketPrice: values.ticketPrice,
        totalSeats: values.totalSeats,
        ...(validTiers && validTiers.length > 0
          ? { seatTiers: validTiers }
          : {}),
        ...(validShowtimes && validShowtimes.length > 0
          ? { showtimes: validShowtimes }
          : {}),
        ...(eventImages.length > 0 ? { images: eventImages } : {}),
        description: values.description?.trim()
          ? values.description.trim()
          : undefined,
      });
      setSeatTiers(DEFAULT_SEAT_TIERS);
      setShowtimes(DEFAULT_SHOWTIMES);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to create event",
      );
    }
  };

  const handleAddSeats = async (eventId: string): Promise<void> => {
    const seats = seatsToAdd[eventId] ?? 0;
    if (!Number.isInteger(seats) || seats < 1) {
      setActionError("Seats to add must be a positive integer.");
      return;
    }
    setActionError(null);
    try {
      await addSeatsMutation.mutateAsync({ id: eventId, seats });
      setSeatsToAdd((prev) => ({ ...prev, [eventId]: 0 }));
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to add seats",
      );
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
        <form
          onSubmit={handleSubmit(onCreate)}
          className="grid gap-4 sm:grid-cols-2"
        >
          <h2 className="font-display text-lg font-semibold text-foreground sm:col-span-2">
            Create New Event
          </h2>

          <div>
            <label className="block text-xs font-medium text-foreground">
              Event Code{" "}
              <span className="text-muted-foreground">
                (optional — auto-generated)
              </span>
            </label>
            <Input
              type="text"
              placeholder="Auto-generated if left blank"
              {...register("eventCode")}
              className="mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">
              Name
            </label>
            <Input type="text" {...register("name")} className="mt-1" />
            {errors.name && (
              <p className="mt-1 text-xs text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">
              Venue
            </label>
            <Input type="text" {...register("venue")} className="mt-1" />
            {errors.venue && (
              <p className="mt-1 text-xs text-destructive">
                {errors.venue.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">
              Category
            </label>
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
              <p className="mt-1 text-xs text-destructive">
                {errors.category.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">
              Date &amp; Time
            </label>
            <Controller
              control={control}
              name="dateTime"
              render={({ field }) => {
                const parsed = field.value ? new Date(field.value) : undefined;
                const validDate =
                  parsed && !Number.isNaN(parsed.getTime())
                    ? parsed
                    : undefined;
                const timePart = field.value?.includes("T")
                  ? field.value.split("T")[1].slice(0, 5)
                  : "19:00";

                const updateDateTime = (
                  nextDate: Date | undefined,
                  nextTime: string,
                ): void => {
                  if (!nextDate) {
                    field.onChange("");
                    return;
                  }
                  const datePart = nextDate.toLocaleDateString("en-CA");
                  field.onChange(`${datePart}T${nextTime || "19:00"}`);
                };

                return (
                  <Popover
                    open={datePickerOpen}
                    onOpenChange={setDatePickerOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-1 h-10 w-full justify-start gap-2 font-normal"
                      >
                        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="truncate tabular-nums">
                          {validDate
                            ? `${format(validDate, "MMM d, yyyy")} · ${timePart}`
                            : "Select date & time"}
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
                        onTimeChange={(time) =>
                          updateDateTime(validDate ?? new Date(), time)
                        }
                      />
                    </PopoverContent>
                  </Popover>
                );
              }}
            />
            {errors.dateTime && (
              <p className="mt-1 text-xs text-destructive">
                {errors.dateTime.message}
              </p>
            )}
          </div>

          <div className="sm:col-span-2 flex items-center gap-2">
            <input
              id="use-seat-tiers"
              type="checkbox"
              checked={useSeatTiers}
              onChange={(e) => setUseSeatTiers(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <label
              htmlFor="use-seat-tiers"
              className="text-xs font-medium text-foreground"
            >
              Configure Theater / Hall Seating Tiers (e.g., Royal, Recliner)
            </label>
          </div>

          {useSeatTiers ? (
            <>
              <SeatTierBuilder tiers={seatTiers} onChange={setSeatTiers} />
              <ShowtimesBuilder showtimes={showtimes} onChange={setShowtimes} />
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:col-span-2">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Price ($)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  {...register("ticketPrice")}
                  className="mt-1"
                />
                {errors.ticketPrice && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.ticketPrice.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Total Seats
                </label>
                <Input
                  type="number"
                  min={1}
                  {...register("totalSeats")}
                  className="mt-1"
                />
                {errors.totalSeats && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.totalSeats.message}
                  </p>
                )}
              </div>
            </div>
          )}

          <EventImagesBuilder
            images={eventImages}
            onChange={setEventImages}
            onError={setActionError}
          />

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-foreground">
              Description (optional)
            </label>
            <Input type="text" {...register("description")} className="mt-1" />
          </div>

          <div className="sm:col-span-2">
            <Button
              type="submit"
              disabled={isSubmitting || createMutation.isPending}
            >
              {createMutation.isPending ? "Creating..." : "Create Event"}
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-foreground">
          Existing Events
        </h2>
        {isLoading && <AdminEventsSkeleton />}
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
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">
                    {event.name}{" "}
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

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <Input
                type="number"
                min={1}
                placeholder="+Seats"
                value={seatsToAdd[event.id] || ""}
                onChange={(e) =>
                  setSeatsToAdd((prev) => ({
                    ...prev,
                    [event.id]: Number(e.target.value),
                  }))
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
