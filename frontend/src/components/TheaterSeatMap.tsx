import { useMemo } from "react";
import { X } from "lucide-react";
import type { SeatTier } from "../types/api";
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
  selectedSeats,
  selectedTierName,
  maxTickets,
  onToggleSeat,
  isOpen,
  onClose,
  eventName,
  eventTime,
  eventVenue,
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

  const content = (
    <div className="space-y-6 rounded-xl border border-border bg-muted/20 p-4 sm:p-6">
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

      <div className="space-y-3 pt-2">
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
            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-border/50 bg-muted/40">
              <X className="h-2.5 w-2.5" />
            </span>
            Occupied
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-sm bg-indigo-600" />
            Selected
          </span>
        </div>
      </div>
    </div>
  );

  if (isOpen !== undefined) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose?.()}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{eventName ?? "Select Seats"}</DialogTitle>
            {(eventVenue || eventTime) && (
              <DialogDescription>
                {[eventVenue, eventTime].filter(Boolean).join(" · ")}
              </DialogDescription>
            )}
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    );
  }

  return content;
}
