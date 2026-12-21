import { z } from 'zod';
import type { SeatTier } from '../../types/api';
import type { ScheduleSlotInput } from './ShowtimesBuilder';

export const DEFAULT_SEAT_TIERS: SeatTier[] = [
  { name: 'Royal', seats: 10, price: 18 },
  { name: 'Recliner', seats: 50, price: 35 },
];

export const DEFAULT_SCHEDULE_SLOTS: ScheduleSlotInput[] = [
  { id: 'slot-default-1', startTime: '19:00', endTime: '', label: '' },
];

export const FALLBACK_CATEGORIES = [
  'MOVIE',
  'CONCERT',
  'TECH',
  'SPORTS',
  'THEATRE',
  'CONFERENCE',
];

export function isValidGoogleMapsUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl') return true;
    if (host === 'goo.gl' && parsed.pathname.startsWith('/maps')) return true;
    if (host === 'maps.google.com' || /^maps\.google\.[a-z.]+$/.test(host)) {
      return true;
    }
    if (
      (host === 'google.com' ||
        host === 'www.google.com' ||
        /^(www\.)?google\.[a-z.]+$/.test(host)) &&
      parsed.pathname.startsWith('/maps')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const eventFormSchema = z.object({
  eventCode: z.string().trim().max(50, 'Max 50 characters').optional(),
  name: z.string().trim().min(1, 'Name is required').max(150, 'Max 150 characters'),
  venue: z.string().trim().min(1, 'Venue is required').max(150, 'Max 150 characters'),
  venueAddress: z.string().trim().min(1, 'Full address is required').max(300, 'Max 300 characters'),
  googleMapsUrl: z
    .string()
    .trim()
    .max(500, 'Max 500 characters')
    .refine(isValidGoogleMapsUrl, {
      message:
        'Enter a valid Google Maps link (e.g. https://maps.google.com/... or https://maps.app.goo.gl/...)',
    })
    .optional()
    .or(z.literal('')),
  category: z.string().trim().min(1, 'Category is required').max(60, 'Max 60 characters'),
  dateTime: z.string().min(1, 'Date & time is required'),
  releaseDate: z.string().optional(),
  durationMinutes: z
    .union([
      z.literal(''),
      z.coerce
        .number()
        .int('Duration must be a whole number')
        .positive('Duration must be positive')
        .max(1000, 'Max 1000 minutes'),
    ])
    .optional(),
  seatingMode: z.enum(['SEAT_MAP', 'TIER_ONLY']).default('SEAT_MAP'),
  ticketPrice: z.coerce.number().nonnegative('Must be >= 0'),
  totalSeats: z.coerce.number().int('Must be a whole number').positive('Must be at least 1'),
  description: z.string().max(1000, 'Max 1000 characters').optional(),
});

export type EventFormValues = z.infer<typeof eventFormSchema>;

export function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function toLocalDateInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA');
}

export function toLocalTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDuration(minutes?: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
