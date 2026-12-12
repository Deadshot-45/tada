import { Clock, Plus, Trash2 } from 'lucide-react';
import type { EventShowtime } from '../../types/api';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

interface ShowtimesBuilderProps {
  showtimes: EventShowtime[];
  onChange: (showtimes: EventShowtime[]) => void;
}

const FORMAT_OPTIONS = ['2D', '3D', 'IMAX', 'Standard'];

export function ShowtimesBuilder({ showtimes, onChange }: ShowtimesBuilderProps) {
  function updateSlot(index: number, field: keyof EventShowtime, value: string): void {
    onChange(
      showtimes.map((slot, idx) => (idx === index ? { ...slot, [field]: value } : slot)),
    );
  }

  function addSlot(): void {
    const id = `slot-${Date.now().toString(36)}`;
    onChange([...showtimes, { id, time: '09:00 PM', format: '2D' }]);
  }

  function removeSlot(index: number): void {
    if (showtimes.length <= 1) return;
    onChange(showtimes.filter((_, idx) => idx !== index));
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Available Showtime Slots
            </p>
            <p className="text-xs text-muted-foreground">
              Add daily showtimes &amp; formats available for booking.
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addSlot}>
          <Plus className="h-3.5 w-3.5" />
          Add Slot
        </Button>
      </div>

      <div className="space-y-2">
        {showtimes.map((slot, index) => (
          <div key={slot.id} className="grid grid-cols-12 items-center gap-2">
            <Input
              type="text"
              placeholder="e.g. 07:30 PM"
              value={slot.time}
              onChange={(e) => updateSlot(index, 'time', e.target.value)}
              className="col-span-7"
            />
            <div className="col-span-4">
              <Select
                value={slot.format}
                onValueChange={(value) => updateSlot(index, 'format', value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMAT_OPTIONS.map((fmt) => (
                    <SelectItem key={fmt} value={fmt}>
                      {fmt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={showtimes.length <= 1}
              aria-label={`Remove showtime ${slot.time}`}
              onClick={() => removeSlot(index)}
              className="col-span-1 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
