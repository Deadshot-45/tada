import { CalendarRange, Clock, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

export const MAX_SCHEDULE_DAYS = 31;
export const MAX_SHOWTIME_SLOTS = 150;

export interface ScheduleSlotInput {
  id: string;
  startTime: string; // HH:mm
  endTime: string;   // optional HH:mm
  label: string;
}

export interface GeneratedSession {
  key: string;
  dateTime: string;
  endsAt?: string;
  label?: string;
  dateLabel: string;
  timeLabel: string;
}

export interface ScheduleGenerationResult {
  sessions: GeneratedSession[];
  errors: string[];
}

function parseLocalDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d, 0, 0, 0, 0);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function parseTimeParts(timeStr: string): { hours: number; minutes: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

export function generateScheduleSessions(params: {
  startDate: string;
  endDate: string;
  repeatDaily: boolean;
  slots: ScheduleSlotInput[];
}): ScheduleGenerationResult {
  const errors: string[] = [];
  const start = parseLocalDate(params.startDate);
  if (!start) {
    return { sessions: [], errors: [] };
  }

  const endInput = params.endDate.trim();
  const end = endInput ? parseLocalDate(endInput) : new Date(start);
  if (!end) {
    return { sessions: [], errors: ['Enter a valid end date.'] };
  }

  if (end < start) {
    return { sessions: [], errors: ['End date cannot be earlier than start date.'] };
  }

  const effectiveEnd = params.repeatDaily ? end : new Date(start);
  const totalDays =
    Math.floor((effectiveEnd.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  if (totalDays > MAX_SCHEDULE_DAYS) {
    return {
      sessions: [],
      errors: [`Schedule range cannot exceed ${MAX_SCHEDULE_DAYS} days.`],
    };
  }

  if (params.slots.length === 0) {
    return { sessions: [], errors: ['Add at least one time slot.'] };
  }

  const parsedSlots: Array<{
    start: { hours: number; minutes: number };
    end: { hours: number; minutes: number } | null;
    label?: string;
  }> = [];

  for (let i = 0; i < params.slots.length; i += 1) {
    const slot = params.slots[i];
    const startParts = parseTimeParts(slot.startTime);
    if (!startParts) {
      errors.push(`Slot ${i + 1}: enter a valid start time.`);
      continue;
    }

    let endParts: { hours: number; minutes: number } | null = null;
    if (slot.endTime.trim()) {
      endParts = parseTimeParts(slot.endTime);
      if (!endParts) {
        errors.push(`Slot ${i + 1}: enter a valid end time.`);
        continue;
      }
      const startMinutes = startParts.hours * 60 + startParts.minutes;
      const endMinutes = endParts.hours * 60 + endParts.minutes;
      if (endMinutes <= startMinutes) {
        errors.push(`Slot ${i + 1}: end time must be after start time.`);
        continue;
      }
    }

    const label = slot.label.trim();
    parsedSlots.push({
      start: startParts,
      end: endParts,
      ...(label ? { label } : {}),
    });
  }

  const sessions: GeneratedSession[] = [];
  const seen = new Set<string>();
  const cursor = new Date(start);

  while (cursor <= effectiveEnd) {
    for (const slot of parsedSlots) {
      const startDateTime = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate(),
        slot.start.hours,
        slot.start.minutes,
        0,
        0,
      );
      const iso = startDateTime.toISOString();
      if (seen.has(iso)) {
        errors.push(`Duplicate session on ${format(startDateTime, 'MMM d, yyyy h:mm a')}.`);
        continue;
      }
      seen.add(iso);

      const endDateTime = slot.end
        ? new Date(
            cursor.getFullYear(),
            cursor.getMonth(),
            cursor.getDate(),
            slot.end.hours,
            slot.end.minutes,
            0,
            0,
          )
        : undefined;

      sessions.push({
        key: iso,
        dateTime: iso,
        ...(endDateTime ? { endsAt: endDateTime.toISOString() } : {}),
        ...(slot.label ? { label: slot.label } : {}),
        dateLabel: format(startDateTime, 'EEE, MMM d, yyyy'),
        timeLabel: endDateTime
          ? `${format(startDateTime, 'h:mm a')} – ${format(endDateTime, 'h:mm a')}`
          : format(startDateTime, 'h:mm a'),
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  if (sessions.length > MAX_SHOWTIME_SLOTS) {
    errors.push(
      `Generated schedule has ${sessions.length} sessions (maximum is ${MAX_SHOWTIME_SLOTS}). Reduce days or daily slots.`,
    );
  }

  sessions.sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  return { sessions, errors };
}

interface ShowtimesBuilderProps {
  startDate: string;
  endDate: string;
  repeatDaily: boolean;
  slots: ScheduleSlotInput[];
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onRepeatDailyChange: (value: boolean) => void;
  onSlotsChange: (slots: ScheduleSlotInput[]) => void;
  preview: ScheduleGenerationResult;
}

export function ShowtimesBuilder({
  startDate,
  endDate,
  repeatDaily,
  slots,
  onStartDateChange,
  onEndDateChange,
  onRepeatDailyChange,
  onSlotsChange,
  preview,
}: ShowtimesBuilderProps) {
  function updateSlot(
    index: number,
    field: keyof Omit<ScheduleSlotInput, 'id'>,
    value: string,
  ): void {
    onSlotsChange(
      slots.map((slot, idx) => (idx === index ? { ...slot, [field]: value } : slot)),
    );
  }

  function addSlot(): void {
    const id = `slot-${Date.now().toString(36)}-${slots.length}`;
    onSlotsChange([...slots, { id, startTime: '20:00', endTime: '', label: '' }]);
  }

  function removeSlot(index: number): void {
    if (slots.length <= 1) return;
    onSlotsChange(slots.filter((_, idx) => idx !== index));
  }

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Schedule &amp; Sessions
            </p>
            <p className="text-xs text-muted-foreground">
              Configure single-day or multi-day sessions. Each generated slot is saved as a bookable Showtime.
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addSlot}>
          <Plus className="h-3.5 w-3.5" />
          Add Slot
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="schedule-start-date" className="block text-xs font-medium text-foreground">
            Start Date
          </label>
          <Input
            id="schedule-start-date"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="schedule-end-date" className="block text-xs font-medium text-foreground">
            End Date <span className="text-muted-foreground">(optional, inclusive)</span>
          </label>
          <Input
            id="schedule-end-date"
            type="date"
            min={startDate || undefined}
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
          />
        </div>
      </div>

      <label
        htmlFor="repeat-daily-toggle"
        className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
      >
        <input
          id="repeat-daily-toggle"
          type="checkbox"
          checked={repeatDaily}
          onChange={(e) => onRepeatDailyChange(e.target.checked)}
          className="h-4 w-4 rounded border-border accent-primary"
        />
        Repeat daily time slots from start date through end date (inclusive)
      </label>

      <div className="space-y-2">
        <div className="hidden grid-cols-12 gap-2 px-1 text-[11px] font-medium text-muted-foreground sm:grid">
          <span className="col-span-3">Start Time</span>
          <span className="col-span-3">End Time (optional)</span>
          <span className="col-span-5">Session Label (optional)</span>
          <span className="col-span-1" />
        </div>
        {slots.map((slot, index) => (
          <div key={slot.id} className="grid grid-cols-12 items-center gap-2">
            <Input
              type="time"
              aria-label={`Slot ${index + 1} start time`}
              value={slot.startTime}
              onChange={(e) => updateSlot(index, 'startTime', e.target.value)}
              className="col-span-5 sm:col-span-3"
            />
            <Input
              type="time"
              aria-label={`Slot ${index + 1} end time`}
              value={slot.endTime}
              onChange={(e) => updateSlot(index, 'endTime', e.target.value)}
              className="col-span-5 sm:col-span-3"
            />
            <Input
              type="text"
              maxLength={60}
              aria-label={`Slot ${index + 1} label`}
              placeholder="e.g. Morning, IMAX, VIP"
              value={slot.label}
              onChange={(e) => updateSlot(index, 'label', e.target.value)}
              className="col-span-10 sm:col-span-5"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={slots.length <= 1}
              aria-label={`Remove slot ${index + 1}`}
              onClick={() => removeSlot(index)}
              className="col-span-2 text-destructive hover:text-destructive sm:col-span-1"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      {preview.errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          {preview.errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      )}

      {preview.sessions.length > 0 && (
        <div className="space-y-2 rounded-lg border border-border bg-background p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>
              Schedule Preview ({preview.sessions.length}{' '}
              {preview.sessions.length === 1 ? 'session' : 'sessions'})
            </span>
          </div>
          <div className="max-h-40 space-y-1 overflow-y-auto pr-1 text-xs">
            {preview.sessions.map((session) => (
              <div
                key={session.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-muted/40 px-2.5 py-1.5"
              >
                <span className="font-medium text-foreground">{session.dateLabel}</span>
                <span className="tabular-nums text-muted-foreground">
                  {session.timeLabel}
                  {session.label ? ` · ${session.label}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
