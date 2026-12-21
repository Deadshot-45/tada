import { format } from 'date-fns';
import { BarChart3, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { getEventImageUrl } from '../../lib/eventVisuals';
import type { EventItem } from '../../types/api';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import { formatDuration } from './eventFormHelpers';

interface AdminEventRowCardProps {
  event: EventItem;
  seatsToAddValue: number | undefined;
  isAddingSeats: boolean;
  isDeleting: boolean;
  onSeatsToAddChange: (value: number) => void;
  onAddSeats: () => void;
  onOpenAnalytics: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function AdminEventRowCard({
  event,
  seatsToAddValue,
  isAddingSeats,
  isDeleting,
  onSeatsToAddChange,
  onAddSeats,
  onOpenAnalytics,
  onEdit,
  onDelete,
}: AdminEventRowCardProps) {
  const isPast = new Date(event.dateTime).getTime() <= Date.now();
  const soldOut = event.seatsAvailable <= 0;
  const durationLabel = formatDuration(event.durationMinutes);
  const pctBooked =
    event.totalSeats > 0
      ? Math.min(
          100,
          Math.round(((event.totalSeats - event.seatsAvailable) / event.totalSeats) * 100),
        )
      : 0;

  return (
    <Card className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <img
          src={event.imageUrl || getEventImageUrl(event.category)}
          alt={event.name}
          className="h-14 w-16 shrink-0 rounded-lg object-cover"
        />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-foreground">{event.name}</p>
            <span className="font-mono text-xs text-muted-foreground">({event.eventCode})</span>
            <Badge variant="secondary" className="text-[10px]">
              {event.category}
            </Badge>
            {event.seatingMode && (
              <Badge variant="outline" className="text-[10px]">
                {event.seatingMode === 'TIER_ONLY' ? 'Tier Only' : 'Seat Map'}
              </Badge>
            )}
            {isPast ? (
              <Badge variant="outline" className="text-[10px] text-muted-foreground">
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
              : ''}
            {durationLabel ? ` · ${durationLabel}` : ''}
            {' · '}
            {format(new Date(event.dateTime), 'MMM d, yyyy · h:mm a')}
            {event.showtimeSlots && event.showtimeSlots.length > 0
              ? ` · ${event.showtimeSlots.length} ${event.showtimeSlots.length === 1 ? 'session' : 'sessions'}`
              : ''}
          </p>

          {event.googleMapsUrl && (
            <a
              href={event.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Open in Google Maps
              <ExternalLink className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            </a>
          )}

          <div className="flex items-center gap-3 pt-0.5">
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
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
          value={seatsToAddValue || ''}
          onChange={(e) => onSeatsToAddChange(Number(e.target.value))}
          className="w-24"
        />
        <Button type="button" variant="outline" size="sm" disabled={isAddingSeats} onClick={onAddSeats}>
          Add Seats
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onOpenAnalytics} className="gap-1.5">
          <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.75} />
          Analytics
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onEdit} className="gap-1.5">
          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
          Edit
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isDeleting}
          onClick={onDelete}
          className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          Delete
        </Button>
      </div>
    </Card>
  );
}
