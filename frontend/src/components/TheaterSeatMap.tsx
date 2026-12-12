import { useMemo } from 'react';
import { X } from 'lucide-react';

interface TheaterSeatMapProps {
  totalSeats: number;
  seatsAvailable: number;
  ticketPrice: number;
  selectedSeats: string[];
  onToggleSeat: (seatId: string) => void;
}

interface SeatRowConfig {
  row: string;
  section: 'BOX' | 'ROYAL';
  leftSeats: number[];
  rightSeats: number[];
  bestRange?: [number, number];
}

const SEAT_ROWS: SeatRowConfig[] = [
  { row: 'BA', section: 'BOX', leftSeats: [10, 9, 8, 7], rightSeats: [6, 5, 4, 3, 2, 1] },
  { row: 'A', section: 'ROYAL', leftSeats: [20, 19, 18, 17, 16], rightSeats: [15, 14, 13, 12, 11, 10, 9, 8], bestRange: [11, 17] },
  { row: 'B', section: 'ROYAL', leftSeats: [20, 19, 18, 17, 16], rightSeats: [15, 14, 13, 12, 11, 10, 9, 8], bestRange: [11, 17] },
  { row: 'C', section: 'ROYAL', leftSeats: [20, 19, 18, 17, 16], rightSeats: [15, 14, 13, 12, 11, 10, 9, 8], bestRange: [11, 17] },
  { row: 'D', section: 'ROYAL', leftSeats: [18, 17, 16, 15], rightSeats: [14, 13, 12, 11, 10, 9, 8, 7], bestRange: [10, 15] },
  { row: 'E', section: 'ROYAL', leftSeats: [18, 17, 16, 15], rightSeats: [14, 13, 12, 11, 10, 9, 8, 7], bestRange: [10, 15] },
];

export function TheaterSeatMap({
  totalSeats,
  seatsAvailable,
  ticketPrice,
  selectedSeats,
  onToggleSeat,
}: TheaterSeatMapProps) {
  const occupiedSet = useMemo(() => {
    const allIds: string[] = [];
    for (const r of SEAT_ROWS) {
      for (const n of [...r.leftSeats, ...r.rightSeats]) {
        allIds.push(`${r.row}${n}`);
      }
    }
    const bookedRatio =
      totalSeats > 0 ? Math.max(0, Math.min(1, (totalSeats - seatsAvailable) / totalSeats)) : 0;
    const occupiedTarget = Math.min(
      Math.max(0, allIds.length - seatsAvailable),
      Math.round(allIds.length * bookedRatio),
    );
    const occupied = new Set<string>();
    // Deterministically mark middle-right seats as occupied so availability stays realistic
    let step = 0;
    while (occupied.size < occupiedTarget && step < allIds.length * 2) {
      const idx = (step * 7 + 5) % allIds.length;
      occupied.add(allIds[idx]);
      step += 1;
    }
    return occupied;
  }, [totalSeats, seatsAvailable]);

  const boxRows = SEAT_ROWS.filter((r) => r.section === 'BOX');
  const royalRows = SEAT_ROWS.filter((r) => r.section === 'ROYAL');

  const renderSeatButton = (row: SeatRowConfig, num: number) => {
    const seatId = `${row.row}${num}`;
    const isOccupied = occupiedSet.has(seatId);
    const isSelected = selectedSeats.includes(seatId);
    const isBest =
      row.bestRange !== undefined && num >= row.bestRange[0] && num <= row.bestRange[1];
    const maxReached = !isSelected && selectedSeats.length >= seatsAvailable;

    return (
      <button
        key={seatId}
        type="button"
        disabled={isOccupied || maxReached}
        onClick={() => onToggleSeat(seatId)}
        aria-label={`Seat ${seatId}${isOccupied ? ' occupied' : isSelected ? ' selected' : ''}`}
        className={`flex h-7 w-7 items-center justify-center rounded-md border text-[11px] font-medium tabular-nums transition-colors ${
          isOccupied
            ? 'cursor-not-allowed border-border/50 bg-muted/40 text-muted-foreground/50'
            : isSelected
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
              : isBest
                ? 'border-sky-400/60 bg-sky-500/15 text-foreground hover:border-indigo-500'
                : 'border-border bg-background text-foreground hover:border-indigo-500'
        } disabled:opacity-50`}
      >
        {isOccupied ? <X className="h-3 w-3" /> : num}
      </button>
    );
  };

  const renderSection = (title: string, rows: SeatRowConfig[]) => (
    <div className="space-y-3">
      <p className="text-center text-xs font-bold tracking-wider text-foreground uppercase">
        {title} : ${ticketPrice.toFixed(2)}
      </p>
      <div className="space-y-2 overflow-x-auto pb-1">
        {rows.map((r) => (
          <div key={r.row} className="flex min-w-max items-center justify-center gap-6">
            <span className="w-6 text-right text-xs font-semibold text-muted-foreground">
              {r.row}
            </span>
            <div className="flex items-center gap-1.5">
              {r.leftSeats.map((n) => renderSeatButton(r, n))}
            </div>
            <div className="w-6" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              {r.rightSeats.map((n) => renderSeatButton(r, n))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 rounded-xl border border-border bg-muted/20 p-4 sm:p-6">
      {renderSection('BOX', boxRows)}
      {renderSection('ROYAL', royalRows)}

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
}
