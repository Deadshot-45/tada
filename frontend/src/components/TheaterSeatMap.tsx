import { useMemo } from "react";
import { Clock, X } from "lucide-react";
import type { SeatItem, SeatTier } from "../types/api";
import type { ShowtimeSlot } from "../lib/eventVisuals";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

interface TheaterSeatMapProps {
  totalSeats: number;
  seatsAvailable: number;
  ticketPrice: number;
  seatTiers?: SeatTier[] | null;
  seats?: SeatItem[];
  currentUserId?: string;
  isDisabled?: boolean;
  selectedSeats: string[];
  selectedTierName: string | null;
  maxTickets?: number;
  onToggleSeat: (seatId: string, tierName: string | null) => void;
  isOpen?: boolean;
  onClose?: () => void;
  eventName?: string;
  eventDate?: number | string;
  eventTime?: string;
  eventVenue?: string;
  showtimes?: ShowtimeSlot[];
  selectedShowtime?: ShowtimeSlot | null;
  onSelectShowtime?: (slot: ShowtimeSlot) => void;
  selectedLanguage?: string;
  selectedSeatLabels?: string[];
  totalPreview?: string;
  isHolding?: boolean;
  holdError?: string | null;
  onProceedToCheckout?: () => void;
}

interface SeatRowConfig {
  row: string;
  tierName: string;
  price: number;
  leftSeats: number[];
  rightSeats: number[];
  isBestRow?: boolean;
}

const DEFAULT_ROWS: SeatRowConfig[] = [
  {
    row: "BA",
    tierName: "BOX",
    price: 0,
    leftSeats: [10, 9, 8, 7],
    rightSeats: [6, 5, 4, 3, 2, 1],
  },
  {
    row: "A",
    tierName: "ROYAL",
    price: 0,
    leftSeats: [14, 13, 12, 11],
    rightSeats: [10, 9, 8, 7, 6, 5],
    isBestRow: true,
  },
  {
    row: "B",
    tierName: "ROYAL",
    price: 0,
    leftSeats: [14, 13, 12, 11],
    rightSeats: [10, 9, 8, 7, 6, 5],
    isBestRow: true,
  },
  {
    row: "C",
    tierName: "ROYAL",
    price: 0,
    leftSeats: [14, 13, 12, 11],
    rightSeats: [10, 9, 8, 7, 6, 5],
  },
];

function buildRowsFromTiers(tiers: SeatTier[]): SeatRowConfig[] {
  const rows: SeatRowConfig[] = [];
  const rowLabels = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let rowCursor = 0;

  for (const tier of tiers) {
    let remaining = tier.seats;
    let seatNumber = 1;
    const prefix = tier.name.slice(0, 2).toUpperCase();

    while (remaining > 0) {
      const count = Math.min(10, remaining);
      const mid = Math.ceil(count / 2);
      const nums = Array.from({ length: count }, (_, i) => seatNumber + i);
      const label =
        rowCursor < rowLabels.length
          ? `${prefix}-${rowLabels[rowCursor]}`
          : `${prefix}${rowCursor}`;

      rows.push({
        row: label,
        tierName: tier.name,
        price: tier.price,
        leftSeats: nums.slice(0, mid),
        rightSeats: nums.slice(mid),
        isBestRow:
          tier.name.toLowerCase().includes("royal") ||
          tier.name.toLowerCase().includes("recliner"),
      });

      remaining -= count;
      seatNumber += count;
      rowCursor += 1;
    }
  }

  return rows;
}

export function TheaterSeatMap({
  totalSeats,
  seatsAvailable,
  ticketPrice,
  seatTiers,
  seats,
  currentUserId,
  isDisabled = false,
  selectedSeats,
  selectedTierName,
  maxTickets,
  onToggleSeat,
  isOpen,
  onClose,
  eventName,
  eventDate,
  eventTime,
  eventVenue,
  showtimes,
  selectedShowtime,
  onSelectShowtime,
  selectedLanguage,
  selectedSeatLabels,
  totalPreview,
  isHolding = false,
  holdError = null,
  onProceedToCheckout,
}: TheaterSeatMapProps) {
  const rows = useMemo<SeatRowConfig[]>(() => {
    if (seatTiers && seatTiers.length > 0) {
      return buildRowsFromTiers(seatTiers);
    }
    return DEFAULT_ROWS.map((r) => ({ ...r, price: ticketPrice }));
  }, [seatTiers, ticketPrice]);

  const occupiedSet = useMemo(() => {
    const allIds: string[] = [];
    for (const r of rows) {
      for (const n of [...r.leftSeats, ...r.rightSeats]) {
        allIds.push(`${r.row}-${n}`);
      }
    }
    const bookedRatio =
      totalSeats > 0
        ? Math.max(0, Math.min(1, (totalSeats - seatsAvailable) / totalSeats))
        : 0;
    const occupiedTarget = Math.min(
      Math.max(0, allIds.length - seatsAvailable),
      Math.round(allIds.length * bookedRatio),
    );
    const occupied = new Set<string>();
    let step = 0;
    while (occupied.size < occupiedTarget && step < allIds.length * 2) {
      const idx = (step * 7 + 3) % allIds.length;
      occupied.add(allIds[idx]);
      step += 1;
    }
    return occupied;
  }, [rows, totalSeats, seatsAvailable]);

  const sections = useMemo(() => {
    const grouped = new Map<string, { price: number; rows: SeatRowConfig[] }>();
    for (const r of rows) {
      const existing = grouped.get(r.tierName);
      if (existing) {
        existing.rows.push(r);
      } else {
        grouped.set(r.tierName, { price: r.price, rows: [r] });
      }
    }
    return Array.from(grouped.entries());
  }, [rows]);

  const seatLimit =
    maxTickets !== undefined
      ? Math.min(maxTickets, seatsAvailable)
      : seatsAvailable;

  function renderSeatButton(r: SeatRowConfig, num: number) {
    const seatId = `${r.row}-${num}`;
    const isOccupied = occupiedSet.has(seatId);
    const isSelected = selectedSeats.includes(seatId);
    const maxReached = !isSelected && selectedSeats.length >= seatLimit;
    const tierLocked =
      selectedTierName !== null &&
      selectedTierName !== r.tierName &&
      selectedSeats.length > 0;

    return (
      <button
        key={seatId}
        type="button"
        disabled={isOccupied || maxReached || tierLocked}
        onClick={() => onToggleSeat(seatId, r.tierName)}
        aria-label={`Seat ${seatId} (${r.tierName})${isOccupied ? " occupied" : isSelected ? " selected" : ""}`}
        className={`flex h-7 w-7 items-center justify-center rounded-md border text-[11px] font-medium tabular-nums transition-colors ${
          isOccupied
            ? "cursor-not-allowed border-border/50 bg-muted/40 text-muted-foreground/50"
            : isSelected
              ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
              : r.isBestRow
                ? "border-sky-400/60 bg-sky-500/15 text-foreground hover:border-indigo-500"
                : "border-border bg-background text-foreground hover:border-indigo-500"
        } disabled:opacity-40`}
      >
        {isOccupied ? <X className="h-3 w-3" /> : num}
      </button>
    );
  }

  const liveRows = useMemo(() => {
    if (!seats || seats.length === 0) return null;
    const grouped = new Map<string, SeatItem[]>();
    const sorted = [...seats].sort(
      (a, b) => a.rowLabel.localeCompare(b.rowLabel) || a.seatNumber - b.seatNumber,
    );
    for (const s of sorted) {
      const list = grouped.get(s.rowLabel);
      if (list) list.push(s);
      else grouped.set(s.rowLabel, [s]);
    }
    return Array.from(grouped.entries());
  }, [seats]);

  function renderLiveSeatButton(seat: SeatItem) {
    const now = Date.now();
    const isExpiredHold =
      seat.status === "HELD" &&
      (!seat.holdExpiresAt || new Date(seat.holdExpiresAt).getTime() <= now);
    const effectiveStatus = isExpiredHold ? "AVAILABLE" : seat.status;
    const isHeldByMe =
      effectiveStatus === "HELD" &&
      Boolean(currentUserId && seat.heldByUserId === currentUserId);
    const isHeldByOther = effectiveStatus === "HELD" && !isHeldByMe;
    const isBooked = effectiveStatus === "BOOKED";
    const isSelected = selectedSeats.includes(seat.id);
    const maxReached =
      maxTickets !== undefined && !isSelected && selectedSeats.length >= maxTickets;
    const disabled = isDisabled || isBooked || isHeldByOther || maxReached;

    const statusLabel = isBooked
      ? "Booked"
      : isHeldByOther
        ? "Held by another user"
        : isHeldByMe
          ? "Held by you"
          : "Available";

    return (
      <button
        key={seat.id}
        type="button"
        disabled={disabled}
        onClick={() => onToggleSeat(seat.id, null)}
        aria-label={`Row ${seat.rowLabel} Seat ${seat.seatNumber} - ${statusLabel}${isSelected ? " (Selected)" : ""}`}
        aria-pressed={isSelected}
        className={`flex h-7 w-7 items-center justify-center rounded-md border text-[11px] font-medium tabular-nums transition-colors ${
          isBooked
            ? "cursor-not-allowed border-border/50 bg-muted/40 text-muted-foreground/50"
            : isHeldByOther
              ? "cursor-not-allowed border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
              : isSelected
                ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                : isHeldByMe
                  ? "border-amber-500 bg-amber-500/20 text-foreground hover:border-indigo-500"
                  : "border-border bg-background text-foreground hover:border-indigo-500"
        } disabled:opacity-45`}
      >
        {isBooked ? (
          <X className="h-3 w-3" />
        ) : isHeldByOther || isHeldByMe ? (
          <Clock className="h-3 w-3" />
        ) : (
          seat.seatNumber
        )}
      </button>
    );
  }

  const seatSections = liveRows ? (
    <div className="space-y-3 overflow-x-auto pb-1">
      {liveRows.map(([rowLabel, rowSeats]) => {
        const mid = Math.ceil(rowSeats.length / 2);
        const left = rowSeats.slice(0, mid);
        const right = rowSeats.slice(mid);
        return (
          <div
            key={rowLabel}
            className="flex min-w-max items-center justify-center gap-5"
          >
            <span className="w-10 text-right text-[11px] font-semibold text-muted-foreground">
              {rowLabel}
            </span>
            <div className="flex items-center gap-1.5">
              {left.map((s) => renderLiveSeatButton(s))}
            </div>
            {right.length > 0 && (
              <>
                <div className="w-5" aria-hidden="true" />
                <div className="flex items-center gap-1.5">
                  {right.map((s) => renderLiveSeatButton(s))}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  ) : seats !== undefined ? (
    <div className="py-8 text-center text-sm text-muted-foreground">
      Loading seats for this event...
    </div>
  ) : (
    <div className="space-y-8">
      {sections.map(([tierName, group]) => (
        <div key={tierName} className="space-y-3">
          <p className="text-center text-xs font-bold tracking-wider text-foreground uppercase tabular-nums">
            {tierName} : ${group.price.toFixed(2)}
          </p>
          <div className="space-y-2 overflow-x-auto pb-1">
            {group.rows.map((r) => (
              <div
                key={r.row}
                className="flex min-w-max items-center justify-center gap-5"
              >
                <span className="w-10 text-right text-[11px] font-semibold text-muted-foreground">
                  {r.row}
                </span>
                <div className="flex items-center gap-1.5">
                  {r.leftSeats.map((n) => renderSeatButton(r, n))}
                </div>
                <div className="w-5" aria-hidden="true" />
                <div className="flex items-center gap-1.5">
                  {r.rightSeats.map((n) => renderSeatButton(r, n))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  const screenLegend = (
    <div className="space-y-3">
      <div className="mx-auto max-w-md border-t-2 border-indigo-500/50 pt-1.5 text-center">
        <span className="text-[10px] font-semibold tracking-[0.25em] text-indigo-600 uppercase dark:text-indigo-400">
          Screen This Way
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-sm border border-sky-400/60 bg-sky-500/15" />
          Best Seats
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-sm border border-border bg-background" />
          Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-amber-500/50 bg-amber-500/20">
            <Clock className="h-2.5 w-2.5" />
          </span>
          Held
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-border/50 bg-muted/40">
            <X className="h-2.5 w-2.5" />
          </span>
          Booked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-sm bg-indigo-600" />
          Selected
        </span>
      </div>
    </div>
  );

  if (isOpen !== undefined) {
    const computedTotal =
      totalPreview ?? (selectedSeats.length * ticketPrice).toFixed(2);
    const subtitleParts = [
      typeof eventDate === "string" && eventDate ? eventDate : null,
      eventTime ? (eventVenue ? `${eventTime} at ${eventVenue}` : eventTime) : eventVenue,
    ].filter(Boolean);

    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose?.()}>
        <DialogContent className="fixed inset-0 top-0 left-0 flex h-screen w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-background p-0 shadow-none">
          <DialogHeader className="shrink-0 border-b border-border bg-card px-6 py-4 text-center">
            <DialogTitle className="text-center text-lg font-bold">
              {eventName ?? "Select Seats"}
            </DialogTitle>
            {subtitleParts.length > 0 && (
              <DialogDescription className="text-center text-xs">
                {subtitleParts.join(" · ")}
              </DialogDescription>
            )}
          </DialogHeader>

          {showtimes && showtimes.length > 0 && onSelectShowtime && (
            <div className="shrink-0 border-b border-border bg-card/60 px-6 py-3">
              <div className="mx-auto flex max-w-5xl items-center gap-3 overflow-x-auto">
                {typeof eventDate === "string" && eventDate && (
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                    {eventDate}
                  </span>
                )}
                <div className="flex items-center gap-2.5">
                  {showtimes.map((slot) => {
                    const active = selectedShowtime?.id === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => onSelectShowtime(slot)}
                        className={`min-w-[104px] shrink-0 rounded-xl border px-3.5 py-2 text-center transition-colors ${
                          active
                            ? "border-foreground bg-muted font-semibold text-foreground"
                            : "border-border bg-background text-foreground hover:border-foreground/50"
                        }`}
                      >
                        <p className="text-xs font-semibold">{slot.time}</p>
                        <p className="text-[10px] text-muted-foreground uppercase">
                          {slot.format}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            <div className="mx-auto max-w-5xl">{seatSections}</div>
          </div>

          <div className="shrink-0 border-t border-border bg-card px-4 py-3 sm:px-8">
            <div className="mx-auto max-w-5xl space-y-3">
              {holdError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
                >
                  {holdError}
                </div>
              )}
              {screenLegend}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                <div className="text-xs text-muted-foreground tabular-nums">
                  {selectedSeats.length > 0 ? (
                    <span>
                      <strong className="text-foreground">
                        {selectedSeats.length} Seat{selectedSeats.length > 1 ? "s" : ""}
                      </strong>{" "}
                      ({(selectedSeatLabels && selectedSeatLabels.length > 0 ? selectedSeatLabels : selectedSeats).join(", ")})
                      {selectedLanguage ? ` · ${selectedLanguage}` : ""} ·{" "}
                      <strong className="text-foreground">${computedTotal}</strong>
                    </span>
                  ) : (
                    <span>Select one or more seats to continue to checkout.</span>
                  )}
                </div>

                <Button
                  size="lg"
                  disabled={selectedSeats.length < 1 || isHolding || isDisabled}
                  onClick={onProceedToCheckout}
                  className="rounded-full bg-zinc-900 px-6 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {isHolding
                    ? "Holding Seats..."
                    : selectedSeats.length > 0
                      ? `Hold & Checkout ($${computedTotal})`
                      : "Select Seats"}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <div className="space-y-6 rounded-xl border border-border bg-muted/20 p-4 sm:p-6">
      {seatSections}
      <div className="pt-2">{screenLegend}</div>
    </div>
  );
}
