import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { z } from "zod";
import { ApiError } from "../../api/client";
import {
  addSeatsApi,
  createEventApi,
  deleteEventApi,
  fetchEvents,
  fetchEventsPage,
  updateEventApi,
  type CreateEventPayload,
  type EventImageInput,
  type UpdateEventPayload,
} from "../../api/events";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/calendar";
import { Card } from "../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { EventImagesBuilder } from "../../components/admin/EventImagesBuilder";
import { SeatTierBuilder } from "../../components/admin/SeatTierBuilder";
import {
  ShowtimesBuilder,
  generateScheduleSessions,
  type ScheduleSlotInput,
} from "../../components/admin/ShowtimesBuilder";
import { useDebounce } from "../../hooks/useDebounce";
import { getEventImageUrl, isMovieEvent } from "../../lib/eventVisuals";
import type { EventItem, SeatTier, SeatingMode } from "../../types/api";
import { AdminEventsSkeleton } from "./AdminEventsSkeleton";

const DEFAULT_SEAT_TIERS: SeatTier[] = [
  { name: "Royal", seats: 10, price: 18 },
  { name: "Recliner", seats: 50, price: 35 },
];

const DEFAULT_SCHEDULE_SLOTS: ScheduleSlotInput[] = [
  { id: "slot-default-1", startTime: "19:00", endTime: "", label: "" },
];

function isValidGoogleMapsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === "maps.app.goo.gl") return true;
    if (host === "goo.gl" && parsed.pathname.startsWith("/maps")) return true;
    if (host === "maps.google.com" || /^maps\.google\.[a-z.]+$/.test(host))
      return true;
    if (
      (host === "google.com" ||
        host === "www.google.com" ||
        /^(www\.)?google\.[a-z.]+$/.test(host)) &&
      parsed.pathname.startsWith("/maps")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

type AdminTab = "dashboard" | "create" | "events";

const ADMIN_EVENTS_PAGE_SIZE = 8;

const FALLBACK_CATEGORIES = [
  "MOVIE",
  "CONCERT",
  "TECH",
  "SPORTS",
  "THEATRE",
  "CONFERENCE",
];

// Mirrors backend/src/modules/events/events.schema.ts constraints
const eventFormSchema = z.object({
  eventCode: z.string().trim().max(50, "Max 50 characters").optional(),
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(150, "Max 150 characters"),
  venue: z
    .string()
    .trim()
    .min(1, "Venue is required")
    .max(150, "Max 150 characters"),
  venueAddress: z
    .string()
    .trim()
    .min(1, "Full address is required")
    .max(300, "Max 300 characters"),
  googleMapsUrl: z
    .string()
    .trim()
    .max(500, "Max 500 characters")
    .refine(isValidGoogleMapsUrl, {
      message:
        "Enter a valid Google Maps link (e.g. https://maps.google.com/... or https://maps.app.goo.gl/...)",
    })
    .optional()
    .or(z.literal("")),
  category: z
    .string()
    .trim()
    .min(1, "Category is required")
    .max(60, "Max 60 characters"),
  dateTime: z.string().min(1, "Date & time is required"),
  releaseDate: z.string().optional(),
  durationMinutes: z
    .union([
      z.literal(""),
      z.coerce
        .number()
        .int("Duration must be a whole number")
        .positive("Duration must be positive")
        .max(1000, "Max 1000 minutes"),
    ])
    .optional(),
  seatingMode: z.enum(["SEAT_MAP", "TIER_ONLY"]).default("SEAT_MAP"),
  ticketPrice: z.coerce.number().nonnegative("Must be >= 0"),
  totalSeats: z.coerce
    .number()
    .int("Must be a whole number")
    .positive("Must be at least 1"),
  description: z.string().max(1000, "Max 1000 characters").optional(),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toLocalDateInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-CA");
}

function toLocalTimeInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDuration(minutes?: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab: AdminTab =
    rawTab === "create" || rawTab === "events" ? rawTab : "dashboard";

  const setActiveTab = (tab: AdminTab): void => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", tab);
      return next;
    });
  };

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, number>>({});
  const [useSeatTiers, setUseSeatTiers] = useState(false);
  const [seatTiers, setSeatTiers] = useState<SeatTier[]>(DEFAULT_SEAT_TIERS);
  const [scheduleStartDate, setScheduleStartDate] = useState("");
  const [scheduleEndDate, setScheduleEndDate] = useState("");
  const [repeatDaily, setRepeatDaily] = useState(false);
  const [scheduleSlots, setScheduleSlots] = useState<ScheduleSlotInput[]>(
    DEFAULT_SCHEDULE_SLOTS,
  );
  const [eventImages, setEventImages] = useState<EventImageInput[]>([]);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [listSearch, setListSearch] = useState("");
  const [listCategory, setListCategory] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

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

  const debouncedSearch = useDebounce(listSearch.trim(), 250);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, listCategory]);

  // Full list powers dashboard KPIs, category breakdown, and category dropdown options.
  const {
    data: events = [],
    isLoading,
    error: eventsError,
  } = useQuery({
    queryKey: ["events"],
    queryFn: () => fetchEvents(),
  });

  // Server-side paginated query powers the Events Details tab.
  const {
    data: eventsPage,
    isLoading: isPageLoading,
    error: pageError,
  } = useQuery({
    queryKey: [
      "events",
      "admin-page",
      currentPage,
      debouncedSearch,
      listCategory,
    ],
    queryFn: () =>
      fetchEventsPage(
        {
          ...(debouncedSearch ? { name: debouncedSearch } : {}),
          ...(listCategory !== "ALL" ? { category: listCategory } : {}),
        },
        { page: currentPage, limit: ADMIN_EVENTS_PAGE_SIZE },
      ),
    enabled: activeTab === "events",
  });

  const paginatedEvents = eventsPage?.events ?? [];
  const pagination = eventsPage?.pagination ?? {
    page: currentPage,
    limit: ADMIN_EVENTS_PAGE_SIZE,
    total: paginatedEvents.length,
    totalPages: 1,
    hasMore: false,
  };

  const existingCategories = useMemo(() => {
    const fromDb = Array.from(
      new Set(events.map((ev) => ev.category.trim().toUpperCase())),
    ).filter(Boolean);
    return Array.from(new Set([...fromDb, ...FALLBACK_CATEGORIES]));
  }, [events]);

  const metrics = useMemo(() => {
    const now = Date.now();
    let upcoming = 0;
    let soldOut = 0;
    let totalSeats = 0;
    let seatsAvailable = 0;
    let totalSessions = 0;
    const categoryCounts = new Map<string, number>();

    for (const ev of events) {
      if (new Date(ev.dateTime).getTime() > now) {
        upcoming += 1;
      }
      if (ev.seatsAvailable <= 0) {
        soldOut += 1;
      }
      totalSeats += ev.totalSeats;
      seatsAvailable += ev.seatsAvailable;
      totalSessions += ev.showtimeSlots?.length || 1;
      const cat = ev.category.trim().toUpperCase() || "OTHER";
      categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
    }

    const booked = Math.max(0, totalSeats - seatsAvailable);
    const fillRate =
      totalSeats > 0 ? Math.round((booked / totalSeats) * 100) : 0;
    const categories = Array.from(categoryCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        percent:
          events.length > 0 ? Math.round((count / events.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalEvents: events.length,
      upcoming,
      ended: events.length - upcoming,
      soldOut,
      totalSeats,
      seatsAvailable,
      totalSessions,
      fillRate,
      categories,
    };
  }, [events]);

  const upcomingPreview = useMemo(() => {
    const now = Date.now();
    return [...events]
      .filter((ev) => new Date(ev.dateTime).getTime() > now)
      .sort(
        (a, b) =>
          new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
      )
      .slice(0, 5);
  }, [events]);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      eventCode: "",
      name: "",
      venue: "",
      venueAddress: "",
      googleMapsUrl: "",
      category: "",
      dateTime: "",
      releaseDate: "",
      durationMinutes: "",
      seatingMode: "SEAT_MAP",
      ticketPrice: 0,
      totalSeats: 50,
      description: "",
    },
  });

  const selectedCategory = watch("category");
  const descriptionValue = watch("description") ?? "";
  const isMovie = isMovieEvent(selectedCategory ?? "");

  useEffect(() => {
    if (!editingEvent) {
      setUseSeatTiers(isMovie);
    }
  }, [isMovie, editingEvent]);

  useEffect(() => {
    const first = schedulePreview.sessions[0];
    if (first) {
      setValue("dateTime", toLocalDateTimeInput(first.dateTime), {
        shouldValidate: true,
      });
    }
  }, [schedulePreview.sessions, setValue]);

  useEffect(() => {
    if (!useSeatTiers || seatTiers.length === 0 || editingEvent) return;
    const total = seatTiers.reduce(
      (sum, tier) => sum + Math.max(0, tier.seats),
      0,
    );
    const minPrice = Math.min(
      ...seatTiers.map((tier) => Math.max(0, tier.price)),
    );
    setValue("totalSeats", total > 0 ? total : 1);
    setValue("ticketPrice", Number.isFinite(minPrice) ? minPrice : 0);
  }, [useSeatTiers, seatTiers, setValue, editingEvent]);

  const clearFeedback = (): void => {
    setActionError(null);
    setActionSuccess(null);
  };

  const resetFormState = (): void => {
    setEditingEvent(null);
    reset({
      eventCode: "",
      name: "",
      venue: "",
      venueAddress: "",
      googleMapsUrl: "",
      category: "",
      dateTime: "",
      releaseDate: "",
      durationMinutes: "",
      seatingMode: "SEAT_MAP",
      ticketPrice: 0,
      totalSeats: 50,
      description: "",
    });
    setEventImages([]);
    setSeatTiers(DEFAULT_SEAT_TIERS);
    setScheduleStartDate("");
    setScheduleEndDate("");
    setRepeatDaily(false);
    setScheduleSlots(DEFAULT_SCHEDULE_SLOTS);
    setUseSeatTiers(false);
  };

  const startEdit = (event: EventItem): void => {
    clearFeedback();
    setEditingEvent(event);
    setActiveTab("create");
    reset({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      venueAddress: event.venueAddress ?? event.venue,
      googleMapsUrl: event.googleMapsUrl ?? "",
      category: event.category.toUpperCase(),
      dateTime: toLocalDateTimeInput(event.dateTime),
      releaseDate: toLocalDateInput(event.releaseDate),
      durationMinutes: event.durationMinutes ?? "",
      seatingMode: (event.seatingMode ?? "SEAT_MAP") as SeatingMode,
      ticketPrice: Number(event.ticketPrice),
      totalSeats: event.totalSeats,
      description: event.description ?? "",
    });
    setEventImages(
      (event.images ?? []).map((img) => ({
        url: img.url,
        isCover: img.isCover,
      })),
    );
    if (event.seatTiers && event.seatTiers.length > 0) {
      setUseSeatTiers(true);
      setSeatTiers(event.seatTiers);
    } else {
      setUseSeatTiers(false);
      setSeatTiers(DEFAULT_SEAT_TIERS);
    }
    const existingSlots = event.showtimeSlots ?? [];
    if (existingSlots.length > 0) {
      const sorted = [...existingSlots].sort((a, b) =>
        a.dateTime.localeCompare(b.dateTime),
      );
      const firstDate = toLocalDateInput(event.startDate ?? sorted[0].dateTime);
      const lastDate = toLocalDateInput(
        event.endDate ?? sorted[sorted.length - 1].dateTime,
      );
      setScheduleStartDate(firstDate);
      setScheduleEndDate(lastDate);
      setRepeatDaily(firstDate !== lastDate);

      const seenTemplates = new Set<string>();
      const templates: ScheduleSlotInput[] = [];
      for (const slot of sorted) {
        const startTime = toLocalTimeInput(slot.dateTime);
        const endTime = toLocalTimeInput(slot.endsAt);
        const label = slot.label ?? "";
        const key = `${startTime}|${endTime}|${label}`;
        if (!seenTemplates.has(key)) {
          seenTemplates.add(key);
          templates.push({ id: slot.id, startTime, endTime, label });
        }
      }
      setScheduleSlots(
        templates.length > 0 ? templates : DEFAULT_SCHEDULE_SLOTS,
      );
    } else {
      setScheduleStartDate(toLocalDateInput(event.startDate ?? event.dateTime));
      setScheduleEndDate(toLocalDateInput(event.endDate ?? event.dateTime));
      setRepeatDaily(false);
      setScheduleSlots([
        {
          id: `slot-${event.id}`,
          startTime: toLocalTimeInput(event.dateTime) || "19:00",
          endTime: "",
          label: "",
        },
      ]);
    }
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateEventPayload) => createEventApi(payload),
    onSuccess: async (created) => {
      resetFormState();
      setActionSuccess(`Created "${created.name}".`);
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateEventPayload;
    }) => updateEventApi(id, payload),
    onSuccess: async (updated) => {
      resetFormState();
      setActionSuccess(`Updated "${updated.name}".`);
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEventApi(id),
    onSuccess: async () => {
      const deletedName = eventToDelete?.name;
      setEventToDelete(null);
      if (editingEvent && editingEvent.id === eventToDelete?.id) {
        resetFormState();
      }
      setActionSuccess(
        deletedName ? `Deleted "${deletedName}".` : "Event deleted.",
      );
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) =>
      addSeatsApi(id, seats),
    onSuccess: async (updated) => {
      setActionSuccess(
        `Updated capacity for "${updated.name}" (${updated.seatsAvailable} / ${updated.totalSeats} available).`,
      );
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const onSubmit = async (values: EventFormValues): Promise<void> => {
    clearFeedback();
    const parsedDate = new Date(values.dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setActionError("Please enter a valid date and time.");
      return;
    }

    const parsedReleaseDate = values.releaseDate
      ? new Date(`${values.releaseDate}T00:00:00`)
      : undefined;
    if (parsedReleaseDate && Number.isNaN(parsedReleaseDate.getTime())) {
      setActionError("Please enter a valid release date.");
      return;
    }

    const durationNumber =
      typeof values.durationMinutes === "number"
        ? values.durationMinutes
        : undefined;

    if (schedulePreview.errors.length > 0) {
      setActionError(schedulePreview.errors[0]);
      return;
    }

    const validTiers = useSeatTiers
      ? seatTiers.filter((t) => t.name.trim().length > 0 && t.seats > 0)
      : undefined;

    const generatedShowtimeSlots = schedulePreview.sessions.map((session) => ({
      dateTime: session.dateTime,
      ...(session.endsAt ? { endsAt: session.endsAt } : {}),
      ...(session.label ? { label: session.label } : {}),
    }));

    const parsedStartDate = scheduleStartDate
      ? new Date(`${scheduleStartDate}T00:00:00`)
      : undefined;
    const parsedEndDate = scheduleEndDate
      ? new Date(`${scheduleEndDate}T00:00:00`)
      : parsedStartDate;

    const sharedFields = {
      ...(values.eventCode?.trim()
        ? { eventCode: values.eventCode.trim() }
        : {}),
      name: values.name,
      venue: values.venue,
      venueAddress: values.venueAddress.trim(),
      ...(values.googleMapsUrl?.trim()
        ? { googleMapsUrl: values.googleMapsUrl.trim() }
        : { googleMapsUrl: "" }),
      category: values.category,
      dateTime: generatedShowtimeSlots[0]?.dateTime ?? parsedDate.toISOString(),
      ...(parsedStartDate && !Number.isNaN(parsedStartDate.getTime())
        ? { startDate: parsedStartDate.toISOString() }
        : {}),
      ...(parsedEndDate && !Number.isNaN(parsedEndDate.getTime())
        ? { endDate: parsedEndDate.toISOString() }
        : {}),
      ...(parsedReleaseDate
        ? { releaseDate: parsedReleaseDate.toISOString() }
        : {}),
      ...(durationNumber ? { durationMinutes: durationNumber } : {}),
      ticketPrice: values.ticketPrice,
      seatingMode: values.seatingMode,
      ...(validTiers && validTiers.length > 0 ? { seatTiers: validTiers } : {}),
      ...(generatedShowtimeSlots.length > 0
        ? { showtimeSlots: generatedShowtimeSlots }
        : {}),
      ...(eventImages.length > 0 ? { images: eventImages } : {}),
      ...(values.description?.trim()
        ? { description: values.description.trim() }
        : {}),
    };

    try {
      if (editingEvent) {
        await updateMutation.mutateAsync({
          id: editingEvent.id,
          payload: sharedFields,
        });
      } else {
        await createMutation.mutateAsync({
          ...sharedFields,
          totalSeats: values.totalSeats,
        });
      }
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : editingEvent
            ? "Failed to update event"
            : "Failed to create event",
      );
    }
  };

  const handleAddSeats = async (eventId: string): Promise<void> => {
    const seats = seatsToAdd[eventId] ?? 0;
    if (!Number.isInteger(seats) || seats < 1) {
      setActionError("Seats to add must be a positive integer.");
      return;
    }
    clearFeedback();
    try {
      await addSeatsMutation.mutateAsync({ id: eventId, seats });
      setSeatsToAdd((prev) => ({ ...prev, [eventId]: 0 }));
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to add seats",
      );
    }
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!eventToDelete) return;
    clearFeedback();
    try {
      await deleteMutation.mutateAsync(eventToDelete.id);
    } catch (err) {
      setEventToDelete(null);
      setActionError(
        err instanceof ApiError ? err.message : "Failed to delete event",
      );
    }
  };

  const isMutating =
    isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6 pb-8">
      {/* Feedback Alerts */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Section 1: Dashboard */}
      {activeTab === "dashboard" && (
        <section aria-label="Admin dashboard" className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Card className="p-5 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                Total Events
              </p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-foreground">
                {isLoading ? "--" : metrics.totalEvents}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {isLoading
                  ? ""
                  : `${metrics.ended} ended · ${metrics.totalSessions} sessions`}
              </p>
            </Card>
            <Card className="p-5 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                Upcoming
              </p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-foreground">
                {isLoading ? "--" : metrics.upcoming}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Active schedule
              </p>
            </Card>
            <Card className="p-5 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                Sold Out
              </p>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-foreground">
                {isLoading ? "--" : metrics.soldOut}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                At zero capacity
              </p>
            </Card>
            <Card className="p-5 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                Capacity Open
              </p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums text-foreground">
                {isLoading
                  ? "--"
                  : `${metrics.seatsAvailable.toLocaleString()} / ${metrics.totalSeats.toLocaleString()}`}
              </p>
              {!isLoading && metrics.totalSeats > 0 && (
                <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                  {metrics.fillRate}% booked
                </p>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4 p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Events by Category
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab("events")}
                >
                  View all
                </Button>
              </div>
              {isLoading ? (
                <p className="text-xs text-muted-foreground">
                  Loading categories...
                </p>
              ) : metrics.categories.length === 0 ? (
                <p className="text-xs text-muted-foreground">No events yet.</p>
              ) : (
                <div className="space-y-3">
                  {metrics.categories.map((cat) => (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          {cat.name}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {cat.count} ({cat.percent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-primary transition-all"
                          style={{ width: `${cat.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4 p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Upcoming Snapshot
                </h2>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    resetFormState();
                    setActiveTab("create");
                  }}
                >
                  Create Event
                </Button>
              </div>
              {isLoading ? (
                <p className="text-xs text-muted-foreground">
                  Loading upcoming events...
                </p>
              ) : upcomingPreview.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No upcoming events scheduled.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {upcomingPreview.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {ev.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {ev.venue} ·{" "}
                          {format(
                            new Date(ev.dateTime),
                            "MMM d, yyyy · h:mm a",
                          )}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => startEdit(ev)}
                        className="shrink-0 gap-1"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </section>
      )}

      {/* Section 2: Event Creation / Edit Form */}
      {activeTab === "create" && (
        <Card className="p-6 shadow-sm">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-foreground">
                  {editingEvent
                    ? `Edit Event: ${editingEvent.name}`
                    : "Create New Event"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Fields and validation mirror backend event schemas.
                </p>
              </div>
              {editingEvent && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFormState}
                >
                  Cancel Edit
                </Button>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="event-code"
                className="block text-xs font-medium text-foreground"
              >
                Event Code{" "}
                <span className="text-muted-foreground">
                  (optional, auto-generated)
                </span>
              </label>
              <Input
                id="event-code"
                type="text"
                maxLength={50}
                placeholder="Auto-generated if left blank"
                {...register("eventCode")}
              />
              {errors.eventCode && (
                <p className="text-xs text-destructive">
                  {errors.eventCode.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="event-name"
                className="block text-xs font-medium text-foreground"
              >
                Name
              </label>
              <Input
                id="event-name"
                type="text"
                maxLength={150}
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="event-venue"
                className="block text-xs font-medium text-foreground"
              >
                Venue Name
              </label>
              <Input
                id="event-venue"
                type="text"
                maxLength={150}
                {...register("venue")}
              />
              {errors.venue && (
                <p className="text-xs text-destructive">
                  {errors.venue.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="event-venue-address"
                className="block text-xs font-medium text-foreground"
              >
                Full Address
              </label>
              <Input
                id="event-venue-address"
                type="text"
                maxLength={300}
                placeholder="Street address, area, city, state, postal code"
                {...register("venueAddress")}
              />
              {errors.venueAddress && (
                <p className="text-xs text-destructive">
                  {errors.venueAddress.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="event-google-maps-url"
                className="block text-xs font-medium text-foreground"
              >
                Google Maps URL{" "}
                <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="event-google-maps-url"
                type="url"
                maxLength={500}
                placeholder="https://maps.google.com/... or https://maps.app.goo.gl/..."
                {...register("googleMapsUrl")}
              />
              {errors.googleMapsUrl && (
                <p className="text-xs text-destructive">
                  {errors.googleMapsUrl.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Category
              </label>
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
              {errors.category && (
                <p className="text-xs text-destructive">
                  {errors.category.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Date &amp; Time
              </label>
              <Controller
                control={control}
                name="dateTime"
                render={({ field }) => {
                  const parsed = field.value
                    ? new Date(field.value)
                    : undefined;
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
                          className="h-10 w-full justify-start gap-2 font-normal"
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
                <p className="text-xs text-destructive">
                  {errors.dateTime.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Seating Mode
              </label>
              <Controller
                control={control}
                name="seatingMode"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select seating mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SEAT_MAP">
                        Seat Map (reserved seats)
                      </SelectItem>
                      <SelectItem value="TIER_ONLY">
                        Tier Only (general tiers)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Movie Metadata Fields (backed by releaseDate & durationMinutes) */}
            <div className="space-y-1.5">
              <label
                htmlFor="release-date"
                className="block text-xs font-medium text-foreground"
              >
                Release Date{" "}
                <span className="text-muted-foreground">
                  (optional, movies)
                </span>
              </label>
              <Input
                id="release-date"
                type="date"
                {...register("releaseDate")}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="duration-minutes"
                className="block text-xs font-medium text-foreground"
              >
                Duration (minutes){" "}
                <span className="text-muted-foreground">
                  (optional, max 1000)
                </span>
              </label>
              <Input
                id="duration-minutes"
                type="number"
                min={1}
                max={1000}
                placeholder="e.g. 165"
                {...register("durationMinutes")}
              />
              {errors.durationMinutes && (
                <p className="text-xs text-destructive">
                  {errors.durationMinutes.message}
                </p>
              )}
            </div>

            <ShowtimesBuilder
              startDate={scheduleStartDate}
              endDate={scheduleEndDate}
              repeatDaily={repeatDaily}
              slots={scheduleSlots}
              onStartDateChange={(value) => {
                setScheduleStartDate(value);
                if (value && (!scheduleEndDate || scheduleEndDate < value)) {
                  setScheduleEndDate(value);
                }
              }}
              onEndDateChange={setScheduleEndDate}
              onRepeatDailyChange={setRepeatDaily}
              onSlotsChange={setScheduleSlots}
              preview={schedulePreview}
            />

            <div className="flex items-center gap-2 sm:col-span-2">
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
              <SeatTierBuilder tiers={seatTiers} onChange={setSeatTiers} />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="ticket-price"
                    className="block text-xs font-medium text-foreground"
                  >
                    Price ($)
                  </label>
                  <Input
                    id="ticket-price"
                    type="number"
                    step="0.01"
                    min={0}
                    {...register("ticketPrice")}
                  />
                  {errors.ticketPrice && (
                    <p className="text-xs text-destructive">
                      {errors.ticketPrice.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="total-seats"
                    className="block text-xs font-medium text-foreground"
                  >
                    Total Seats{" "}
                    {editingEvent && (
                      <span className="text-muted-foreground">
                        (use Add Seats to increase)
                      </span>
                    )}
                  </label>
                  <Input
                    id="total-seats"
                    type="number"
                    min={1}
                    disabled={Boolean(editingEvent)}
                    {...register("totalSeats")}
                  />
                  {errors.totalSeats && (
                    <p className="text-xs text-destructive">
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

            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="event-description"
                  className="block text-xs font-medium text-foreground"
                >
                  Description (optional)
                </label>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {descriptionValue.length} / 1000
                </span>
              </div>
              <textarea
                id="event-description"
                rows={3}
                maxLength={1000}
                {...register("description")}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Event summary, highlights, or screening notes..."
              />
              {errors.description && (
                <p className="text-xs text-destructive">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <Button type="submit" disabled={isMutating}>
                {editingEvent
                  ? updateMutation.isPending
                    ? "Saving..."
                    : "Save Changes"
                  : createMutation.isPending
                    ? "Creating..."
                    : "Create Event"}
              </Button>
              {editingEvent && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetFormState}
                  disabled={isMutating}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </Card>
      )}

      {/* Section 3: Events Details with Server-Side Pagination */}
      {activeTab === "events" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Events Details{" "}
              <span className="text-sm font-normal text-muted-foreground tabular-nums">
                ({pagination.total})
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder="Search by event name..."
                  className="pl-9"
                />
              </div>
              <Select value={listCategory} onValueChange={setListCategory}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Categories</SelectItem>
                  {existingCategories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {(isPageLoading || isLoading) && <AdminEventsSkeleton />}

          {(pageError || eventsError) && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
            >
              Failed to load events from the backend.
            </div>
          )}

          {!isPageLoading && !pageError && paginatedEvents.length === 0 && (
            <Card className="p-8 text-center">
              <p className="text-sm font-medium text-foreground">
                No events found
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {pagination.total === 0 &&
                !debouncedSearch &&
                listCategory === "ALL"
                  ? "Create your first event using the Event Creation tab."
                  : "Adjust your search or category filter to see more events."}
              </p>
            </Card>
          )}

          {paginatedEvents.map((event) => {
            const isPast = new Date(event.dateTime).getTime() <= Date.now();
            const soldOut = event.seatsAvailable <= 0;
            const durationLabel = formatDuration(event.durationMinutes);
            const pctBooked =
              event.totalSeats > 0
                ? Math.min(
                    100,
                    Math.round(
                      ((event.totalSeats - event.seatsAvailable) /
                        event.totalSeats) *
                        100,
                    ),
                  )
                : 0;

            return (
              <Card
                key={event.id}
                className="flex flex-col justify-between gap-4 p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <img
                    src={event.imageUrl || getEventImageUrl(event.category)}
                    alt={event.name}
                    className="h-14 w-16 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-foreground">
                        {event.name}
                      </p>
                      <span className="font-mono text-xs text-muted-foreground">
                        ({event.eventCode})
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        {event.category}
                      </Badge>
                      {event.seatingMode && (
                        <Badge variant="outline" className="text-[10px]">
                          {event.seatingMode === "TIER_ONLY"
                            ? "Tier Only"
                            : "Seat Map"}
                        </Badge>
                      )}
                      {isPast ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] text-muted-foreground"
                        >
                          Ended
                        </Badge>
                      ) : soldOut ? (
                        <Badge className="border-0 bg-destructive/15 text-[10px] text-destructive">
                          Sold Out
                        </Badge>
                      ) : (
                        <Badge className="border-0 bg-emerald-500/15 text-[10px] text-emerald-700 dark:text-emerald-300">
                          Upcoming
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {event.venue}
                      {event.venueAddress && event.venueAddress !== event.venue
                        ? ` — ${event.venueAddress}`
                        : ""}
                      {durationLabel ? ` · ${durationLabel}` : ""}
                      {" · "}
                      {format(new Date(event.dateTime), "MMM d, yyyy · h:mm a")}
                      {event.showtimeSlots && event.showtimeSlots.length > 0
                        ? ` · ${event.showtimeSlots.length} ${event.showtimeSlots.length === 1 ? "session" : "sessions"}`
                        : ""}
                    </p>
                    {event.googleMapsUrl && (
                      <a
                        href={event.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Open in Google Maps
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                    <div className="flex items-center gap-3 pt-0.5">
                      <p className="text-xs tabular-nums text-muted-foreground">
                        {event.seatsAvailable} / {event.totalSeats} seats · $
                        {Number(event.ticketPrice).toFixed(2)}
                      </p>
                      <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-muted sm:block">
                        <div
                          className="h-full bg-primary transition-all"
                          style={{ width: `${pctBooked}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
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
                    disabled={addSeatsMutation.isPending}
                    onClick={() => void handleAddSeats(event.id)}
                  >
                    Add Seats
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => startEdit(event)}
                    className="gap-1.5"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={deleteMutation.isPending}
                    onClick={() => setEventToDelete(event)}
                    className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </Card>
            );
          })}

          {/* Pagination Controls */}
          {!isPageLoading && !pageError && pagination.totalPages > 1 && (
            <nav
              aria-label="Events pagination"
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
            >
              <p className="text-xs tabular-nums text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} events)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                  className="gap-1"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    !pagination.hasMore &&
                    pagination.page >= pagination.totalPages
                  }
                  onClick={() =>
                    setCurrentPage((prev) =>
                      Math.min(pagination.totalPages, prev + 1),
                    )
                  }
                  className="gap-1"
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </nav>
          )}
        </div>
      )}

      {/* Scope Transparency Note */}
      <div className="border-t border-border pt-4 text-xs text-muted-foreground">
        Backend admin endpoints currently cover Event Management (`POST
        /events`, `PUT /events/:id`, `DELETE /events/:id`, `POST
        /events/:id/add-seats`). User Management and global Booking Management
        endpoints are not yet exposed by the backend.
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(eventToDelete)}
        onOpenChange={(open) => {
          if (!open) setEventToDelete(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Event</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{" "}
              <strong className="text-foreground">{eventToDelete?.name}</strong>
              ? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEventToDelete(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleConfirmDelete()}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
