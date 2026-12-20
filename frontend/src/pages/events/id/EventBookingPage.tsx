import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  SlidersHorizontal,
  Ticket,
} from "lucide-react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ApiError } from "../../../api/client";
import {
  bookTicketsApi,
  fetchEventById,
  fetchEventSeats,
  holdSeatsApi,
} from "../../../api/events";
import { useAuth } from "../../../context/AuthContext";
import { ImageWithTicketLoader } from "../../../components/ImageWithTicketLoader";
import { TheaterSeatMap } from "../../../components/TheaterSeatMap";
import { TierPlacementPreview } from "../../../features/booking/TierPlacementPreview";
import { Button } from "../../../components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import {
  getCategoryVisual,
  getEventLanguages,
  type ShowtimeSlot,
} from "../../../lib/eventVisuals";
import type { ShowtimeRecord, TicketTierRecord } from "../../../types/api";
import { EventBookingSkeleton } from "./EventBookingSkeleton";

function resolvePeriod(timeLabel: string): "Morning" | "Afternoon" | "Evening" {
  const upper = timeLabel.toUpperCase();
  const match = upper.match(/(\d{1,2})/);
  if (!match) return "Evening";
  let hour = Number(match[1]);
  if (upper.includes("PM") && hour < 12) hour += 12;
  if (upper.includes("AM") && hour === 12) hour = 0;
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

interface NormalizedShowtime extends ShowtimeSlot {
  dateTime: string;
  endsAt: string | null;
  endTime: string | null;
  dateKey: string;
  dateLabel: string;
  dayNum: string;
  weekday: string;
  month: string;
  label: string | null;
  seatsAvailable: number;
}

function toNormalizedShowtime(slot: ShowtimeRecord): NormalizedShowtime {
  const d = new Date(slot.dateTime);
  const labelTimeMatch = slot.label?.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
  const labelFormatMatch = slot.label?.match(/\(([^)]+)\)/);
  const time = labelTimeMatch
    ? labelTimeMatch[1].toUpperCase()
    : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const endTime = slot.endsAt
    ? new Date(slot.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : null;
  const format = (labelFormatMatch?.[1] ??
    "Standard") as ShowtimeSlot["format"];
  const dayNum = d.toLocaleDateString(undefined, { day: "2-digit" });
  const weekday = d.toLocaleDateString(undefined, { weekday: "short" });
  const month = d
    .toLocaleDateString(undefined, { month: "short" })
    .toUpperCase();

  return {
    id: slot.id,
    dateTime: slot.dateTime,
    endsAt: slot.endsAt ?? null,
    endTime,
    dateKey: d.toISOString().slice(0, 10),
    dateLabel: `${weekday} ${dayNum} ${month}`,
    dayNum,
    weekday,
    month,
    time,
    period: resolvePeriod(time),
    format,
    label: slot.label,
    seatsAvailable: slot.seatsAvailable,
  };
}

export function EventBookingPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const {
    data: event,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["events", "detail", id],
    queryFn: () => fetchEventById(id!),
    enabled: Boolean(id),
  });

  const normalizedSlots = useMemo<NormalizedShowtime[]>(() => {
    if (!event) return [];
    if (event.showtimeSlots && event.showtimeSlots.length > 0) {
      return event.showtimeSlots.map(toNormalizedShowtime);
    }
    return [
      toNormalizedShowtime({
        id: event.id,
        dateTime: event.dateTime,
        label: null,
        seatsAvailable: event.seatsAvailable,
      }),
    ];
  }, [event]);

  const languages = useMemo(
    () => (event ? getEventLanguages(event.category) : ["English"]),
    [event],
  );

  const initialLang = searchParams.get("lang");
  const selectedLanguage =
    initialLang && languages.includes(initialLang) ? initialLang : languages[0];

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [formatFilter, setFormatFilter] = useState<string>("ALL");
  const [periodFilter, setPeriodFilter] = useState<string>("ALL");
  const [selectedShowtimeId, setSelectedShowtimeId] = useState<string | null>(
    null,
  );
  const [seatMapOpen, setSeatMapOpen] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [selectedTierName, setSelectedTierName] = useState<string | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [holdError, setHoldError] = useState<string | null>(null);

  const firstUpcomingDateKey = normalizedSlots.find(
    (slot) => new Date(slot.dateTime).getTime() > Date.now(),
  )?.dateKey;
  const effectiveDateKey =
    selectedDateKey ?? firstUpcomingDateKey ?? normalizedSlots[0]?.dateKey;
  const slotsForEffectiveDate = normalizedSlots.filter(
    (slot) => slot.dateKey === effectiveDateKey,
  );
  const autoSelectedSlot =
    slotsForEffectiveDate.length === 1 &&
    new Date(slotsForEffectiveDate[0].dateTime).getTime() > Date.now() &&
    slotsForEffectiveDate[0].seatsAvailable > 0
      ? slotsForEffectiveDate[0]
      : null;
  // Seat-map flows require an explicit time choice. Tier passes can skip this
  // step when a date has a single upcoming showtime.
  const effectiveShowtimeId =
    selectedShowtimeId ??
    (event?.seatingMode === "TIER_ONLY" ? autoSelectedSlot?.id : null) ??
    null;

  useEffect(() => {
    if (normalizedSlots.length === 0) return;
    const upcomingDateKeys = normalizedSlots
      .filter((slot) => new Date(slot.dateTime).getTime() > Date.now())
      .map((slot) => slot.dateKey);
    const dates = Array.from(new Set(upcomingDateKeys));
    if (
      !selectedDateKey ||
      (dates.length > 0 && !dates.includes(selectedDateKey))
    ) {
      setSelectedDateKey(dates[0] ?? normalizedSlots[0].dateKey);
    }
  }, [normalizedSlots, selectedDateKey]);

  const activeShowtime = useMemo(
    () => normalizedSlots.find((s) => s.id === effectiveShowtimeId) ?? null,
    [normalizedSlots, effectiveShowtimeId],
  );

  const { data: seatsPayload } = useQuery({
    queryKey: ["events", "seats", id, effectiveShowtimeId],
    queryFn: () => fetchEventSeats(id!, effectiveShowtimeId!),
    enabled: Boolean(
      id &&
        effectiveShowtimeId &&
        (event?.seatingMode === "TIER_ONLY" || seatMapOpen),
    ),
  });

  const seats = seatsPayload?.seats ?? [];
  const tiers = seatsPayload?.tiers ?? [];

  const holdMutation = useMutation({
    mutationFn: ({
      showtimeId,
      seatIds,
    }: {
      showtimeId: string;
      seatIds: string[];
    }) => holdSeatsApi(id!, showtimeId, seatIds),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["events", "seats", id, effectiveShowtimeId],
      });
    },
    onError: async (err) => {
      setHoldError(
        err instanceof ApiError
          ? err.message
          : "Unable to hold selected seats. Please try again.",
      );
      await queryClient.invalidateQueries({
        queryKey: ["events", "seats", id, effectiveShowtimeId],
      });
    },
  });

  const tierBookingMutation = useMutation({
    mutationFn: (input: {
      showtimeId: string;
      tierId: string;
      tickets: number;
    }) => bookTicketsApi(id!, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });

  useEffect(() => {
    const selectedTier = seatsPayload?.tiers?.find(
      (tier) => tier.id === selectedTierId,
    );
    if (selectedTier && ticketQuantity > selectedTier.seatsAvailable) {
      setTicketQuantity(Math.max(1, selectedTier.seatsAvailable));
    }
  }, [seatsPayload, selectedTierId, ticketQuantity]);

  if (isLoading) {
    return <EventBookingSkeleton />;
  }

  if (error || !event) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">Event not found.</p>
        <Button asChild variant="outline" className="mt-4 rounded-full">
          <Link to="/">Back to events</Link>
        </Button>
      </div>
    );
  }

  const visual = getCategoryVisual(event.category);

  const dateStrip = Array.from(
    new Map(
      normalizedSlots
        .filter((slot) => new Date(slot.dateTime).getTime() > Date.now())
        .map((slot) => [
          slot.dateKey,
          {
            dateKey: slot.dateKey,
            dayNum: slot.dayNum,
            weekday: slot.weekday,
            month: slot.month,
            dateLabel: slot.dateLabel,
          },
        ]),
    ).values(),
  );

  const activeDateKey = selectedDateKey ?? dateStrip[0]?.dateKey ?? "";
  const slotsForDate = normalizedSlots.filter(
    (slot) => slot.dateKey === activeDateKey,
  );
  const filteredShowtimes = slotsForDate.filter((slot) => {
    if (event.seatingMode === "TIER_ONLY") return true;
    if (formatFilter !== "ALL" && slot.format !== formatFilter) return false;
    if (periodFilter !== "ALL" && slot.period !== periodFilter) return false;
    return true;
  });

  const activeSlotSeatsAvailable =
    seatsPayload?.showtime?.seatsAvailable ??
    activeShowtime?.seatsAvailable ??
    event.seatsAvailable;
  const activeSlotDateTime =
    seatsPayload?.showtime?.dateTime ??
    activeShowtime?.dateTime ??
    event.dateTime;
  const isPast = new Date(activeSlotDateTime) <= new Date();
  const soldOut = activeSlotSeatsAvailable <= 0;
  const matchedSeatTier =
    selectedTierName && event.seatTiers
      ? event.seatTiers.find((t) => t.name === selectedTierName)
      : undefined;
  const selectedTicketTier = tiers.find((tier) => tier.id === selectedTierId);
  const unitPrice = selectedTicketTier
    ? Number(selectedTicketTier.price)
    : matchedSeatTier
      ? Number(matchedSeatTier.price)
      : Number(event.ticketPrice);
  const isTierOnly = event.seatingMode === "TIER_ONLY";
  const ticketCount = isTierOnly ? ticketQuantity : selectedSeats.length;

  const computedTotal =
    seats.length > 0
      ? selectedSeats.reduce((sum, seatId) => {
          const seat = seats.find((s) => s.id === seatId);
          const tier =
            seat?.tier ??
            tiers.find((candidate) => candidate.id === seat?.tierId);
          return sum + Number(seat?.price ?? tier?.price ?? event.ticketPrice);
        }, 0)
      : unitPrice * ticketCount;
  const totalPreview = computedTotal.toFixed(2);

  const selectedSeatLabels = selectedSeats.map((seatId) => {
    const seat = seats.find((s) => s.id === seatId);
    if (!seat) return seatId;
    const tier =
      seat.tier ?? tiers.find((candidate) => candidate.id === seat.tierId);
    const tierLabel = tier ? ` · ${tier.name}` : "";
    const price = Number(
      seat.price ?? tier?.price ?? event.ticketPrice,
    ).toFixed(2);
    return `${seat.rowLabel}${seat.seatNumber}${tierLabel} · $${price}`;
  });

  const getSlotAvailability = (slot: NormalizedShowtime): number =>
    slot.id === effectiveShowtimeId
      ? (seatsPayload?.showtime.seatsAvailable ?? slot.seatsAvailable)
      : slot.seatsAvailable;

  const handleLanguageChange = (lang: string): void => {
    setSearchParams({ lang });
  };

  const handleToggleSeat = (seatId: string, tierName: string | null): void => {
    setSelectedSeats((prev) => {
      const next = prev.includes(seatId)
        ? prev.filter((s) => s !== seatId)
        : [...prev, seatId];
      if (next.length === 0) {
        setSelectedTierName(null);
      } else if (tierName) {
        setSelectedTierName(tierName);
      } else {
        const selectedTiers = new Set(
          next
            .map((id) => {
              const seat = seats.find((item) => item.id === id);
              return (
                seat?.tier?.name ??
                tiers.find((tier) => tier.id === seat?.tierId)?.name ??
                null
              );
            })
            .filter((name): name is string => name !== null),
        );
        setSelectedTierName(
          selectedTiers.size === 1 ? Array.from(selectedTiers)[0] : null,
        );
      }
      return next;
    });
  };

  const selectedDateLabel =
    activeShowtime?.dateLabel ??
    dateStrip.find((d) => d.dateKey === activeDateKey)?.dateLabel ??
    "";

  const handleSelectShowtimeId = (slotId: string | null): void => {
    setSeatMapOpen(false);
    setSelectedShowtimeId(slotId);
    setSelectedSeats([]);
    setSelectedTierName(null);
    setSelectedTierId(null);
    setTicketQuantity(1);
    setHoldError(null);
    tierBookingMutation.reset();
  };

  const handleSelectDateKey = (dateKey: string): void => {
    setSeatMapOpen(false);
    setSelectedDateKey(dateKey);
    setSelectedSeats([]);
    setSelectedTierName(null);
    setSelectedTierId(null);
    setTicketQuantity(1);
    setHoldError(null);
    setSelectedShowtimeId(null);
    tierBookingMutation.reset();
  };

  const handleSelectTicketTier = (tier: TicketTierRecord): void => {
    setSelectedTierId(tier.id);
    setTicketQuantity(1);
    tierBookingMutation.reset();
  };

  const handleConfirmTierBooking = (): void => {
    if (!activeShowtime || !selectedTicketTier || ticketQuantity < 1) return;
    if (
      new Date(activeShowtime?.dateTime ?? "") <= new Date() ||
      selectedTicketTier.seatsAvailable < ticketQuantity
    )
      return;
    if (!user) {
      navigate("/login");
      return;
    }
    tierBookingMutation.mutate({
      showtimeId: activeShowtime.id,
      tierId: selectedTicketTier.id,
      tickets: ticketQuantity,
    });
  };

  const handleProceedToCheckout = async (): Promise<void> => {
    if (ticketCount < 1 || !activeShowtime || isPast || soldOut) return;
    if (!user) {
      navigate("/login");
      return;
    }
    setHoldError(null);
    try {
      const heldSeats = await holdMutation.mutateAsync({
        showtimeId: activeShowtime.id,
        seatIds: selectedSeats,
      });
      const holdExpiresAt = heldSeats[0]?.holdExpiresAt ?? null;
      navigate(`/events/${event.id}/checkout`, {
        state: {
          showtimeId: activeShowtime.id,
          selectedSeats,
          selectedSeatLabels,
          holdExpiresAt,
          selectedTierName,
          selectedLanguage,
          selectedShowtime: activeShowtime,
          selectedDateLabel,
          unitPrice,
          totalPreview,
        },
      });
    } catch {
      // The mutation reports the actionable API error inline and refreshes seat availability.
    }
  };

  if (isTierOnly) {
    if (tierBookingMutation.isSuccess) {
      const booking = tierBookingMutation.data;
      return (
        <section
          role="status"
          className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-emerald-500/30 bg-card p-6 text-center shadow-xs sm:p-8"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            <Ticket className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-foreground">
            Booking confirmed
          </h2>
          <p className="text-sm text-muted-foreground">
            {ticketQuantity} {ticketQuantity === 1 ? "ticket" : "tickets"} for{" "}
            {event.name} at {activeShowtime?.time}.
          </p>
          <p className="text-lg font-semibold tabular-nums text-foreground">
            Total paid ${Number(booking.totalPrice).toFixed(2)}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild className="rounded-full">
              <Link to="/bookings">View bookings</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/events">Browse events</Link>
            </Button>
          </div>
        </section>
      );
    }

    const availableTierSlots = filteredShowtimes;
    const hasMultipleDates = dateStrip.length > 1;
    const availableQuantity = selectedTicketTier?.seatsAvailable ?? 0;
    const tierTotal = (unitPrice * ticketQuantity).toFixed(2);

    return (
      <div className="mx-auto w-full max-w-5xl space-y-7 py-6 pb-14">
          <header className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
            <Link
              to={`/events/${event.id}`}
              aria-label="Back to event details"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-2xl font-bold text-foreground">
                {event.name}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" /> {event.venue}
              </p>
            </div>
            <p className="text-sm font-semibold text-foreground">
              From ${Number(event.ticketPrice).toFixed(2)}
            </p>
          </header>

          {hasMultipleDates && (
            <section aria-labelledby="tier-date-heading" className="space-y-3">
              <h2
                id="tier-date-heading"
                className="font-semibold text-foreground"
              >
                Choose a date
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {dateStrip.map((date) => {
                  const active = date.dateKey === activeDateKey;
                  return (
                    <button
                      key={date.dateKey}
                      type="button"
                      aria-label={`Select date ${date.dateLabel}`}
                      aria-pressed={active}
                      onClick={() => handleSelectDateKey(date.dateKey)}
                      className={`flex min-w-20 flex-col items-center rounded-xl px-4 py-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "border border-border bg-card text-foreground hover:bg-muted"}`}
                    >
                      <span className="font-semibold">{date.weekday}</span>
                      <span className="mt-0.5 text-xs opacity-80">
                        {date.dayNum} {date.month}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section aria-labelledby="tier-time-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
              <h2
                id="tier-time-heading"
                className="font-semibold text-foreground"
              >
                {hasMultipleDates ? "Choose a time" : "Showtime"}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableTierSlots.map((slot) => {
                const slotPast =
                  new Date(slot.dateTime).getTime() <= Date.now();
                const slotSeatsAvailable = getSlotAvailability(slot);
                const slotSoldOut = slotSeatsAvailable <= 0;
                const isSelected = effectiveShowtimeId === slot.id;
                const unavailable = slotPast || slotSoldOut;
                if (
                  availableTierSlots.length === 1 &&
                  isSelected &&
                  !unavailable
                ) {
                  return (
                    <span
                      key={slot.id}
                      className="inline-flex items-center gap-2 rounded-full border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-sm font-semibold text-indigo-800 dark:text-indigo-200"
                    >
                      {slot.time}
                      <span className="text-xs font-normal">
                        {slotSeatsAvailable} tickets left
                      </span>
                    </span>
                  );
                }
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={unavailable}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectShowtimeId(slot.id)}
                    className={`rounded-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 ${isSelected ? "border-indigo-600 bg-indigo-500/10 text-indigo-800 dark:text-indigo-200" : "border-border bg-card text-foreground hover:border-foreground/50"}`}
                  >
                    <span className="block text-sm font-semibold">
                      {slot.time}
                      {slot.endTime ? ` – ${slot.endTime}` : ""}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {slotPast
                        ? "Ended"
                        : slotSoldOut
                          ? "Sold out"
                          : `${slot.label ? `${slot.label} · ` : ""}${slotSeatsAvailable} tickets left`}
                    </span>
                  </button>
                );
              })}
              {availableTierSlots.length === 0 && (
                <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  No upcoming showtimes are available for this date.
                </p>
              )}
            </div>
          </section>

          {activeShowtime && !isPast && !soldOut && (
            <section
              aria-labelledby="ticket-tier-heading"
              className="space-y-4"
            >
              <div>
                <h2
                  id="ticket-tier-heading"
                  className="font-display text-xl font-bold text-foreground"
                >
                  Choose your ticket tier
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Select a section, then set how many tickets you need.
                </p>
              </div>

              {seatsPayload === undefined ? (
                <div
                  role="status"
                  className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"
                >
                  Loading ticket tiers…
                </div>
              ) : tiers.length === 0 ? (
                <div
                  role="alert"
                  className="rounded-xl border border-border bg-muted/40 p-5 text-sm text-muted-foreground"
                >
                  No ticket tiers are available for this showtime.
                </div>
              ) : (
                <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr]">
                  <div className="lg:sticky lg:top-24">
                    <TierPlacementPreview
                      tiers={tiers}
                      selectedTierId={selectedTierId}
                      category={event.category}
                      venue={event.venue}
                      onSelectTier={handleSelectTicketTier}
                    />
                  </div>
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                      {tiers.map((tier) => {
                        const selected = selectedTierId === tier.id;
                        const soldOutTier = tier.seatsAvailable <= 0;
                        const tierDetails = event.seatTiers?.find(
                          (detail) => detail.name === tier.name,
                        );
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            disabled={soldOutTier}
                            aria-pressed={selected}
                            aria-label={`${tier.name}, $${Number(tier.price).toFixed(2)}, ${soldOutTier ? "sold out" : `${tier.seatsAvailable} left`}`}
                            onClick={() => handleSelectTicketTier(tier)}
                            className={`flex min-h-24 flex-col justify-between rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "border-indigo-600 bg-indigo-500/10 ring-1 ring-indigo-600/30" : "border-border bg-card hover:border-foreground/50"}`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="font-semibold text-foreground">
                                {tier.name}
                              </span>
                              <span className="text-lg font-bold tabular-nums text-foreground">
                                ${Number(tier.price).toFixed(2)}
                              </span>
                            </div>
                            {tierDetails?.description && (
                              <span className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                                {tierDetails.description}
                              </span>
                            )}
                            {tierDetails?.perks &&
                              tierDetails.perks.length > 0 && (
                                <ul className="mt-2 list-inside list-disc space-y-0.5 text-xs text-muted-foreground">
                                  {tierDetails.perks.map((perk) => (
                                    <li key={perk}>{perk}</li>
                                  ))}
                                </ul>
                              )}
                            <span className="mt-2.5 text-xs text-muted-foreground">
                              {soldOutTier
                                ? "Sold out"
                                : `${tier.seatsAvailable} left`}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {selectedTicketTier && (
                      <div className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                          <label
                            htmlFor="ticket-quantity"
                            className="space-y-1.5"
                          >
                            <span className="block text-sm font-medium text-foreground">
                              Ticket quantity
                            </span>
                            <input
                              id="ticket-quantity"
                              aria-label="Ticket quantity"
                              type="number"
                              min={1}
                              max={availableQuantity}
                              step={1}
                              value={ticketQuantity}
                              onChange={(change) => {
                                const value = Number(change.target.value);
                                setTicketQuantity(
                                  Math.min(
                                    availableQuantity,
                                    Math.max(
                                      1,
                                      Number.isFinite(value)
                                        ? Math.floor(value)
                                        : 1,
                                    ),
                                  ),
                                );
                              }}
                              className="h-10 w-28 rounded-lg border border-input bg-background px-3 text-sm tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                          </label>
                          <p className="text-sm text-muted-foreground">
                            {selectedTicketTier.name} · ${unitPrice.toFixed(2)}{" "}
                            each
                          </p>
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-4">
                          <span className="font-semibold text-foreground">
                            Total
                          </span>
                          <span className="text-xl font-bold tabular-nums text-foreground">
                            ${tierTotal}
                          </span>
                        </div>
                        {tierBookingMutation.error && (
                          <div
                            role="alert"
                            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                          >
                            {tierBookingMutation.error instanceof ApiError
                              ? tierBookingMutation.error.message
                              : "Booking failed. Please try again."}
                          </div>
                        )}
                        <Button
                          type="button"
                          size="lg"
                          disabled={
                            tierBookingMutation.isPending ||
                            ticketQuantity < 1 ||
                            ticketQuantity > availableQuantity
                          }
                          onClick={handleConfirmTierBooking}
                          className="w-full rounded-full"
                        >
                          {tierBookingMutation.isPending
                            ? "Confirming…"
                            : `Confirm booking · $${tierTotal}`}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
    );
  }

  return (
    <div className="space-y-6 pb-14">
      <div className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
        <Link
          to={`/events/${event.id}`}
          aria-label="Back to event details"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div
          className={`relative flex h-16 w-12 shrink-0 items-end overflow-hidden rounded-lg bg-gradient-to-br ${visual.gradient} text-[9px] font-bold text-white shadow`}
        >
          <ImageWithTicketLoader
            src={event.imageUrl}
            alt={event.name}
            className="h-16 w-12 rounded-md object-cover"
          />
        </div>

        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            {event.name}
          </h1>
          <p className="text-xs text-muted-foreground">
            {event.category} · {languages.join(", ")} · ${unitPrice.toFixed(2)}{" "}
            per ticket
          </p>
        </div>
      </div>

      {/* Date picker appears only when the event has multiple upcoming dates. */}
      {dateStrip.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="mr-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
            {dateStrip[0]?.month ?? ""}
          </span>
          {dateStrip.map((d) => {
            const active = d.dateKey === activeDateKey;
            return (
              <button
                key={d.dateKey}
                type="button"
                aria-label={`Select date ${d.dateLabel}`}
                aria-pressed={active}
                onClick={() => handleSelectDateKey(d.dateKey)}
                className={`flex min-w-[52px] flex-col items-center rounded-xl px-3 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "border border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <span className="text-sm font-bold">{d.dayNum}</span>
                <span className="text-[11px] opacity-80">{d.weekday}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Language & Format Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </span>

        {languages.length > 1 ? (
          <Select value={selectedLanguage} onValueChange={handleLanguageChange}>
            <SelectTrigger className="h-8 w-auto gap-1.5 rounded-full border-indigo-400/60 bg-indigo-500/10 px-3.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {languages.map((lang) => (
                <SelectItem key={lang} value={lang}>
                  {lang}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="rounded-full border border-indigo-400/60 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            {selectedLanguage}
          </span>
        )}

        {(["ALL", "2D", "3D", "Standard"] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            onClick={() => setFormatFilter(fmt)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              formatFilter === fmt
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground hover:bg-muted"
            }`}
          >
            {fmt === "ALL" ? "All Formats" : fmt}
          </button>
        ))}

        {(["Morning", "Evening"] as const).map((period) => (
          <button
            key={period}
            type="button"
            onClick={() =>
              setPeriodFilter((prev) => (prev === period ? "ALL" : period))
            }
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              periodFilter === period
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground hover:bg-muted"
            }`}
          >
            {period === "Evening" ? "After 5 PM" : period}
          </button>
        ))}
      </div>

      {/* Availability Legend */}
      <div className="flex flex-wrap items-center gap-5 rounded-xl border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Available ({event.seatsAvailable} seats left)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          Filling fast
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500" />
          Almost full
        </span>
      </div>

      {/* Venue & Showtime Slots Card */}
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold text-foreground">{event.venue}</h2>
          </div>
          <span className="text-xs text-emerald-500">
            {event.seatsAvailable > 0 ? `Available seats (${event.seatsAvailable})` : 'Sold out'}
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          {filteredShowtimes.map((slot) => {
            const isSelected = activeShowtime?.id === slot.id;
            const slotPast = new Date(slot.dateTime) <= new Date();
            const slotSeatsAvailable = getSlotAvailability(slot);
            const slotSoldOut = slotSeatsAvailable <= 0;
            return (
              <button
                key={slot.id}
                type="button"
                disabled={slotPast || slotSoldOut}
                onClick={() => handleSelectShowtimeId(slot.id)}
                className={`min-w-[116px] rounded-xl border px-4 py-2.5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isSelected
                    ? "border-indigo-600 bg-indigo-600/10 text-indigo-700 dark:text-indigo-300"
                    : "border-border bg-background hover:border-foreground/50"
                }`}
              >
                <p className="text-sm font-semibold">
                  {slot.time}
                  {slot.endTime ? ` – ${slot.endTime}` : ""}
                </p>
                <p className="text-[10px] text-muted-foreground uppercase">
                  {slotPast
                    ? "Ended"
                    : slotSoldOut
                      ? "Sold Out"
                      : `${slot.label ?? slot.format} · ${slotSeatsAvailable} left`}
                </p>
              </button>
            );
          })}
        </div>

        {holdError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {holdError}
          </div>
        )}

        {(isPast || soldOut) && (
          <div className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
            {isPast
              ? "This showtime has already started or ended."
              : "This showtime is sold out."}
          </div>
        )}

        {/* Full-Page Theater Seat Selection Dialog (opens only after user selects a time slot) */}
        {activeShowtime && !isPast && !soldOut && (
          <Button
            type="button"
            onClick={() => setSeatMapOpen(true)}
            className="rounded-full"
          >
            Choose seats
          </Button>
        )}

        {activeShowtime && seatMapOpen && !isPast && !soldOut && (
          <TheaterSeatMap
            isOpen={Boolean(activeShowtime)}
            onClose={() => setSeatMapOpen(false)}
            totalSeats={event.totalSeats}
            seatsAvailable={activeSlotSeatsAvailable}
            ticketPrice={Number(event.ticketPrice)}
            seatTiers={
              event.seatTiers?.length
                ? event.seatTiers
                : tiers.map((tier) => ({
                    name: tier.name,
                    seats: tier.capacity,
                    price: Number(tier.price),
                  }))
            }
            seats={seats}
            currentUserId={user?.id}
            isDisabled={isPast || soldOut}
            selectedSeats={selectedSeats}
            selectedSeatLabels={selectedSeatLabels}
            selectedTierName={selectedTierName}
            onToggleSeat={handleToggleSeat}
            eventName={event.name}
            eventDate={activeShowtime.dateLabel}
            eventTime={activeShowtime.time}
            eventVenue={event.venue}
            selectedLanguage={selectedLanguage}
            totalPreview={totalPreview}
            isHolding={holdMutation.isPending}
            holdError={holdError}
            onProceedToCheckout={() => void handleProceedToCheckout()}
          />
        )}
      </div>
    </div>
  );
}
