export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';
export type SeatStatus = 'AVAILABLE' | 'HELD' | 'BOOKED';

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
}

export interface EventShowtime {
  id: string;
  time: string;
  format: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  imageUrl: string | null;
  images?: EventImage[];
  dateTime: string;
  ticketPrice: string | number;
  totalSeats: number;
  seatsAvailable: number;
  seatTiers?: SeatTier[] | null;
  showtimes?: EventShowtime[] | null;
}

export interface SeatItem {
  id: string;
  eventId: string;
  rowLabel: string;
  seatNumber: number;
  price: string | number | null;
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

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: string | number;
  status: BookingStatus;
  bookedAt?: string;
  cancelledAt?: string | null;
  createdAt: string;
  event: EventItem;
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
