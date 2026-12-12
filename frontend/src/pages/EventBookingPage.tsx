import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MapPin, SlidersHorizontal } from "lucide-react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ApiError } from "../api/client";
import { fetchEventById, fetchEventSeats, holdSeatsApi } from "../api/events";
import { useAuth } from "../context/AuthContext";
import { ImageWithTicketLoader } from "../components/ImageWithTicketLoader";
import { TheaterSeatMap } from "../components/TheaterSeatMap";
import { Button } from "../components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  getCategoryVisual,
  getEventLanguages,
  getEventShowtimes,
  isMovieEvent,
  type ShowtimeSlot,
} from "../lib/eventVisuals";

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

  const { data: seats = [] } = useQuery({
    queryKey: ["events", "seats", id],
    queryFn: () => fetchEventSeats(id!),
    enabled: Boolean(id),
  });

  const languages = useMemo(
    () => (event ? getEventLanguages(event.category) : ["English"]),
    [event],
  );

  const initialLang = searchParams.get("lang");
  const selectedLanguage =
    initialLang && languages.includes(initialLang) ? initialLang : languages[0];

  const [selectedDayOffset, setSelectedDayOffset] = useState(0);
  const [formatFilter, setFormatFilter] = useState<string>("ALL");
  const [periodFilter, setPeriodFilter] = useState<string>("ALL");
  const [selectedShowtime, setSelectedShowtime] = useState<ShowtimeSlot | null>(
    null,
  );
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [selectedTierName, setSelectedTierName] = useState<string | null>(null);
  const [holdError, setHoldError] = useState<string | null>(null);

  const holdMutation = useMutation({
    mutationFn: (seatIds: string[]) => holdSeatsApi(id!, seatIds),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["events", "seats", id],
      });
    },
    onError: async (err) => {
      setHoldError(
        err instanceof ApiError
          ? err.message
          : "Unable to hold selected seats. Please try again.",
      );
      await queryClient.invalidateQueries({
        queryKey: ["events", "seats", id],
      });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-20 animate-pulse rounded-2xl bg-muted" />
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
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

  const isScreenShow = isMovieEvent(event.category);
  const visual = getCategoryVisual(event.category);
  const allShowtimes: ShowtimeSlot[] =
    event.showtimes && event.showtimes.length > 0
      ? event.showtimes.map((slot) => ({
          id: slot.id,
          time: slot.time,
          period: resolvePeriod(slot.time),
          format: slot.format as ShowtimeSlot["format"],
        }))
      : getEventShowtimes(event.category);
  const filteredShowtimes = allShowtimes.filter((slot) => {
    if (formatFilter !== "ALL" && slot.format !== formatFilter) return false;
    if (periodFilter !== "ALL" && slot.period !== periodFilter) return false;
    return true;
  });

  const baseDate = new Date(event.dateTime);
  const dateStrip = [0, 1, 2, 3].map((offset) => {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + offset);
    return {
      offset,
      dayNum: d.toLocaleDateString(undefined, { day: "2-digit" }),
      weekday: d.toLocaleDateString(undefined, { weekday: "short" }),
      month: d.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
    };
  });

  const isPast = new Date(event.dateTime) <= new Date();
  const soldOut = event.seatsAvailable <= 0;
  const matchedTier =
    selectedTierName && event.seatTiers
      ? event.seatTiers.find((t) => t.name === selectedTierName)
      : undefined;
  const unitPrice = matchedTier
    ? Number(matchedTier.price)
    : Number(event.ticketPrice);
  const ticketCount = selectedSeats.length;
  const computedTotal =
    seats.length > 0
      ? selectedSeats.reduce((sum, seatId) => {
          const seat = seats.find((s) => s.id === seatId);
          return sum + Number(seat?.price ?? event.ticketPrice);
        }, 0)
      : unitPrice * ticketCount;
  const totalPreview = computedTotal.toFixed(2);

  const selectedSeatLabels = selectedSeats.map((seatId) => {
    const seat = seats.find((s) => s.id === seatId);
    return seat ? `${seat.rowLabel}${seat.seatNumber}` : seatId;
  });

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
      }
      return next;
    });
  };

  const selectedDateItem = dateStrip[selectedDayOffset] ?? dateStrip[0];
  const selectedDateLabel = `${selectedDateItem.weekday} ${selectedDateItem.dayNum} ${selectedDateItem.month}`;

  const handleProceedToCheckout = async (): Promise<void> => {
    if (ticketCount < 1) return;
    if (!user) {
      navigate("/login");
      return;
    }
    setHoldError(null);
    const heldSeats = await holdMutation.mutateAsync(selectedSeats);
    const holdExpiresAt = heldSeats[0]?.holdExpiresAt ?? null;
    navigate(`/events/${event.id}/checkout`, {
      state: {
        selectedSeats,
        selectedSeatLabels,
        holdExpiresAt,
        selectedTierName,
        selectedLanguage,
        selectedShowtime,
        selectedDateLabel,
        unitPrice,
        totalPreview,
      },
    });
  };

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

      {/* Date Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <span className="mr-1 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
          {dateStrip[0].month}
        </span>
        {dateStrip.map((d) => {
          const active = d.offset === selectedDayOffset;
          return (
            <button
              key={d.offset}
              type="button"
              onClick={() => setSelectedDayOffset(d.offset)}
              className={`flex min-w-[52px] flex-col items-center rounded-xl px-3 py-2 text-xs transition-colors ${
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
          <span className="text-xs text-muted-foreground">
            {selectedLanguage} · {event.seatsAvailable} / {event.totalSeats}{" "}
            seats available
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          {filteredShowtimes.map((slot) => {
            const isSelected = selectedShowtime?.id === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                disabled={isPast || soldOut}
                onClick={() => {
                  setSelectedShowtime(slot);
                  setSelectedSeats([]);
                  setSelectedTierName(null);
                }}
                className={`min-w-[116px] rounded-xl border px-4 py-2.5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isSelected
                    ? "border-indigo-600 bg-indigo-600/10 text-indigo-700 dark:text-indigo-300"
                    : "border-border bg-background hover:border-foreground/50"
                }`}
              >
                <p className="text-sm font-semibold">{slot.time}</p>
                <p className="text-[10px] text-muted-foreground uppercase">
                  {slot.format}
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
              ? "This event has already started or ended."
              : "This event is sold out."}
          </div>
        )}

        {/* Full-Page Theater Seat Selection Dialog for screen/showtime events */}
        {isScreenShow && selectedShowtime && !isPast && !soldOut && (
          <TheaterSeatMap
            isOpen={Boolean(selectedShowtime)}
            onClose={() => setSelectedShowtime(null)}
            totalSeats={event.totalSeats}
            seatsAvailable={event.seatsAvailable}
            ticketPrice={Number(event.ticketPrice)}
            seatTiers={event.seatTiers}
            seats={seats}
            currentUserId={user?.id}
            isDisabled={isPast || soldOut}
            selectedSeats={selectedSeats}
            selectedSeatLabels={selectedSeatLabels}
            selectedTierName={selectedTierName}
            onToggleSeat={handleToggleSeat}
            eventName={event.name}
            eventDate={selectedDateLabel}
            eventTime={selectedShowtime.time}
            eventVenue={event.venue}
            showtimes={filteredShowtimes}
            selectedShowtime={selectedShowtime}
            onSelectShowtime={(slot) => {
              setSelectedShowtime(slot);
              setSelectedSeats([]);
              setSelectedTierName(null);
            }}
            selectedLanguage={selectedLanguage}
            totalPreview={totalPreview}
            isHolding={holdMutation.isPending}
            holdError={holdError}
            onProceedToCheckout={() => void handleProceedToCheckout()}
          />
        )}

        {/* Inline Live Seat Map for non-showtime events */}
        {!isScreenShow && seats.length > 0 && (
          <div className="space-y-4">
            <TheaterSeatMap
              totalSeats={event.totalSeats}
              seatsAvailable={event.seatsAvailable}
              ticketPrice={Number(event.ticketPrice)}
              seatTiers={event.seatTiers}
              seats={seats}
              currentUserId={user?.id}
              isDisabled={isPast || soldOut}
              selectedSeats={selectedSeats}
              selectedTierName={selectedTierName}
              onToggleSeat={handleToggleSeat}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3">
              <div className="text-xs text-muted-foreground tabular-nums">
                {selectedSeats.length > 0 ? (
                  <span>
                    <strong className="text-foreground">
                      {selectedSeats.length} Seat
                      {selectedSeats.length > 1 ? "s" : ""}
                    </strong>{" "}
                    ({selectedSeatLabels.join(", ")}) ·{" "}
                    <strong className="text-foreground">${totalPreview}</strong>
                  </span>
                ) : (
                  <span>
                    Select one or more available seats to hold and checkout.
                  </span>
                )}
              </div>
              <Button
                type="button"
                size="lg"
                disabled={
                  selectedSeats.length < 1 ||
                  isPast ||
                  soldOut ||
                  holdMutation.isPending
                }
                onClick={() => void handleProceedToCheckout()}
                className="rounded-full bg-zinc-900 px-6 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {holdMutation.isPending
                  ? "Holding Seats..."
                  : selectedSeats.length > 0
                    ? `Hold & Checkout ($${totalPreview})`
                    : "Select Seats"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
