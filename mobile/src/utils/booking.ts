import { DEFAULT_API_BASE_URL } from '../api/config';
import type {
  BookingItem,
  EventItem,
  SeatItem,
  SeatingMode,
  ShowtimeRecord,
} from '../types/api';

const CATEGORY_IMAGES: Record<string, string> = {
  MOVIE:
    'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=900&q=80',
  CONCERT:
    'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=900&q=80',
  TECH:
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=900&q=80',
  SPORTS:
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=900&q=80',
  THEATRE:
    'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=900&q=80',
  THEATER:
    'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=900&q=80',
  CONFERENCE:
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=900&q=80',
};

const DEFAULT_EVENT_IMAGE =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=80';

export function getCategoryFallbackImage(category: string): string {
  return CATEGORY_IMAGES[category.trim().toUpperCase()] ?? DEFAULT_EVENT_IMAGE;
}

function getApiOrigin(apiBaseUrl: string): string {
  return apiBaseUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
}

export function resolveEventImageUrl(
  event: Pick<EventItem, 'category' | 'imageUrl' | 'images'>,
  apiBaseUrl: string = DEFAULT_API_BASE_URL,
): string {
  const raw =
    event.images?.find((img) => img.isCover)?.url?.trim() ||
    event.images?.[0]?.url?.trim() ||
    event.imageUrl?.trim() ||
    '';

  if (!raw) {
    return getCategoryFallbackImage(event.category);
  }

  const origin = getApiOrigin(apiBaseUrl);

  if (raw.startsWith('/')) {
    return `${origin}${raw}`;
  }

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(raw)) {
    return raw.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, origin);
  }

  return raw;
}

export function formatCurrency(value: string | number): string {
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) {
    return '$0.00';
  }
  return `$${num.toFixed(2)}`;
}

export function formatDuration(minutes?: number | null): string | null {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes) || minutes <= 0) {
    return null;
  }
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

//export function formatShowtimeOnly(isoString: string): string {
//  const date = new Date(isoString);
//  if (Number.isNaN(date.getTime())) {
//    return isoString;
//  }
//  return date.toLocaleTimeString(undefined, {
//    hour: 'numeric',
//    minute: '2-digit',
//  });
//}

export function formatShowtimeOnly(value?: string, isoString?: string): string {
  const raw = value ?? isoString;
  if (!raw) {
    return '';
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }
  return date.toLocaleString(undefined, {
    timeStyle: 'short',
  });
}

export interface ShowtimeDateGroup {
  dateKey: string;
  dateLabel: string;
  slots: ShowtimeRecord[];
}

export function groupShowtimesByDate(showtimes: ShowtimeRecord[]): ShowtimeDateGroup[] {
  const sorted = [...showtimes].sort(
    (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime(),
  );
  const map = new Map<string, ShowtimeDateGroup>();

  for (const slot of sorted) {
    const d = new Date(slot.dateTime);
    const valid = !Number.isNaN(d.getTime());
    const dateKey = valid
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      : slot.dateTime;
    const dateLabel = valid
      ? d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
      : slot.dateTime;

    const existing = map.get(dateKey);
    if (existing) {
      existing.slots.push(slot);
    } else {
      map.set(dateKey, { dateKey, dateLabel, slots: [slot] });
    }
  }

  return Array.from(map.values());
}

const CATEGORY_LANGUAGES: Record<string, string[]> = {
  MOVIE: ['English', 'Hindi', 'Tamil', 'Telugu'],
  THEATRE: ['English', 'Hindi'],
  THEATER: ['English', 'Hindi'],
  CONCERT: ['English', 'Hindi'],
  CONFERENCE: ['English'],
  TECH: ['English'],
  SPORTS: ['English'],
};

export function getEventLanguages(category: string): string[] {
  return CATEGORY_LANGUAGES[category.trim().toUpperCase()] ?? ['English'];
}

export interface CinemaHallGroup {
  hallName: string;
  slots: ShowtimeRecord[];
}

export function groupSlotsByCinemaHall(
  slots: ShowtimeRecord[],
  defaultVenue: string,
  selectedLanguage: string,
  allLanguages: string[],
): CinemaHallGroup[] {
  const lowerLang = selectedLanguage.toLowerCase();
  const otherLangs = allLanguages
    .filter((l) => l.toLowerCase() !== lowerLang)
    .map((l) => l.toLowerCase());

  const filtered = slots.filter((slot) => {
    if (slot.seatsAvailable <= 0) {
      return false;
    }
    const label = (slot.label ?? '').toLowerCase();
    if (!label) return true;
    if (label.includes(lowerLang)) return true;
    return !otherLangs.some((other) => label.includes(other));
  });

  const hallMap = new Map<string, ShowtimeRecord[]>();
  for (const slot of filtered) {
    const rawLabel = slot.label?.trim() ?? '';
    const hallPart = rawLabel.includes('·')
      ? rawLabel.split('·')[0].trim()
      : rawLabel.includes('-')
        ? rawLabel.split('-')[0].trim()
        : '';
    const hallName = hallPart || defaultVenue;
    const existing = hallMap.get(hallName);
    if (existing) {
      existing.push(slot);
    } else {
      hallMap.set(hallName, [slot]);
    }
  }

  return Array.from(hallMap.entries()).map(([hallName, hallSlots]) => ({
    hallName,
    slots: hallSlots,
  }));
}

export function getBookingSeatLabels(booking: BookingItem): string[] {
  return (booking.bookedSeats ?? [])
    .map(({ seat, seatId }) =>
      seat ? `${seat.rowLabel}${seat.seatNumber}` : seatId ?? '',
    )
    .filter(Boolean);
}

export function getBookingQrPayload(booking: BookingItem): string {
  const seatLabels = getBookingSeatLabels(booking);
  return JSON.stringify({
    version: 1,
    bookingId: booking.id,
    status: booking.status,
    event: {
      id: booking.eventId ?? booking.event.id,
      name: booking.event.name,
      category: booking.event.category,
      venue: booking.event.venue,
      dateTime: booking.showtime?.dateTime ?? booking.event.dateTime,
      timeSlot: booking.showtime?.label ?? null,
    },
    ticketCount: seatLabels.length || booking.tickets,
    tier: booking.tier?.name ?? null,
    seats: seatLabels,
    totalPrice: Number(booking.totalPrice),
  });
}

export function resolveSeatingMode(
  event: Pick<EventItem, 'seatingMode'>,
  seats: SeatItem[],
): SeatingMode {
  if (event.seatingMode === 'TIER_ONLY' || (event.seatingMode === undefined && seats.length === 0)) {
    return 'TIER_ONLY';
  }
  return 'SEAT_MAP';
}

export function groupSeatsByRow(seats: SeatItem[]): Array<{ rowLabel: string; seats: SeatItem[] }> {
  const map = new Map<string, SeatItem[]>();
  for (const seat of seats) {
    const existing = map.get(seat.rowLabel);
    if (existing) {
      existing.push(seat);
    } else {
      map.set(seat.rowLabel, [seat]);
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([rowLabel, rowSeats]) => ({
      rowLabel,
      seats: [...rowSeats].sort((a, b) => a.seatNumber - b.seatNumber),
    }));
}

export function calculateSelectedSeatsTotal(
  selectedSeatIds: string[],
  seats: SeatItem[],
  fallbackPrice: string | number,
): number {
  const selectedSet = new Set(selectedSeatIds);
  const fallback = Number(fallbackPrice) || 0;

  return seats.reduce((sum, seat) => {
    if (!selectedSet.has(seat.id)) {
      return sum;
    }
    const rawPrice = seat.price ?? seat.tier?.price ?? fallback;
    const price = Number(rawPrice);
    return sum + (Number.isNaN(price) ? fallback : price);
  }, 0);
}

export function formatShowDateOnly(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const PAYMENT_MODE_LABELS: Record<string, string> = {
  CARD: 'Card',
  UPI: 'UPI',
  NET_BANKING: 'Net Banking',
  WALLET: 'Wallet',
};

export function formatPaymentModeLabel(mode?: string | null): string {
  if (!mode || !mode.trim()) {
    return 'Card';
  }
  const normalized = mode.trim().toUpperCase();
  return PAYMENT_MODE_LABELS[normalized] ?? mode.trim();
}

export function extractShowFormatLabel(label?: string | null): string | null {
  if (!label) return null;
  const trimmed = label.trim();
  if (!trimmed || trimmed.toLowerCase() === 'default') {
    return null;
  }
  const parenMatch = trimmed.match(/\(([^)]+)\)\s*$/);
  if (parenMatch?.[1]) {
    return parenMatch[1].trim();
  }
  const formatMatch = trimmed.match(/\b(3D\s*IMAX|IMAX\s*3D|IMAX|4DX|2D|3D)\b/i);
  if (formatMatch?.[1]) {
    return formatMatch[1].replace(/\s+/g, ' ').trim();
  }
  return trimmed;
}
