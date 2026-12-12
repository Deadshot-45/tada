export type Role = 'USER' | 'ADMIN';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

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

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: string | number;
  status: BookingStatus;
  createdAt: string;
  event: EventItem;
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
