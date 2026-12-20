export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';
export type SeatStatus = 'AVAILABLE' | 'HELD' | 'BOOKED';
export type SeatingMode = 'SEAT_MAP' | 'TIER_ONLY';
export type SpotlightTag = 'TRENDING' | 'POPULAR' | 'SELLING_FAST' | 'FEATURED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface EventImage {
  id: string;
  url: string;
  isCover: boolean;
}

export interface SeatTier {
  name: string;
  seats: number;
  price: number;
  description?: string;
  perks?: string[];
}

export interface TicketTierRecord {
  id: string;
  name: string;
  price: string | number;
  capacity: number;
  seatsAvailable: number;
  sortOrder: number;
}

export interface EventShowtime {
  id: string;
  time: string;
  format: string;
}

export interface ShowtimeRecord {
  id: string;
  dateTime: string;
  endsAt?: string | null;
  label: string | null;
  seatsAvailable: number;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  venueAddress?: string;
  googleMapsUrl?: string | null;
  category: string;
  seatingMode?: SeatingMode;
  imageUrl: string | null;
  images?: EventImage[];
  dateTime: string;
  startDate?: string | null;
  endDate?: string | null;
  releaseDate?: string | null;
  durationMinutes?: number | null;
  ticketPrice: string | number;
  totalSeats: number;
  seatsAvailable: number;
  seatTiers?: SeatTier[] | null;
  ticketTiers?: TicketTierRecord[];
  showtimes?: EventShowtime[] | null;
  showtimeSlots?: ShowtimeRecord[];
  spotlightTag?: SpotlightTag | null;
}

export interface SeatItem {
  id: string;
  rowLabel: string;
  seatNumber: number;
  price: string | number | null;
  tierId?: string | null;
  tier?: Pick<TicketTierRecord, 'id' | 'name' | 'price'> | null;
  status: SeatStatus;
  heldByUserId: string | null;
  holdExpiresAt: string | null;
}

export interface BookedSeatItem {
  id: string;
  bookingId: string;
  eventId: string;
  seatId: string;
  seat?: SeatItem;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  description?: string | null;
  venue: string;
  venueAddress?: string;
  googleMapsUrl?: string | null;
  category: string;
  dateTime: string;
  releaseDate?: string | null;
  durationMinutes?: number | null;
  ticketPrice: string | number;
  imageUrl: string | null;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  showtimeId?: string;
  tierId?: string | null;
  tickets: number;
  totalPrice: string | number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt?: string | null;
  transactionId?: string | null;
  paymentMode?: string | null;
  paymentDetails?: string | null;
  transactionAt?: string | null;
  createdAt?: string;
  event: BookingEventSummary | EventItem;
  showtime?: ShowtimeRecord;
  tier?: TicketTierRecord | null;
  bookedSeats?: BookedSeatItem[];
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface PaginatedEventsResponse {
  events: EventItem[];
  pagination: PaginationMeta;
}

export interface PaginatedBookingsResponse {
  bookings: BookingItem[];
  pagination: PaginationMeta;
}
