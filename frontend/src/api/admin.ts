import { apiFetch } from './client';
import type { BookingStatus, PaginationMeta } from '../types/api';

export type PaymentStatus =
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export type DateRangePreset = 'today' | '7d' | '30d' | '90d' | 'year' | 'all' | 'custom';
export type RevenueGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type ReportType = 'bookings' | 'transactions' | 'events' | 'venues' | 'revenue';

export interface KpiMetric {
  value: number;
  previousValue: number | null;
  changePercent: number | null;
}

export interface RevenuePoint {
  bucket: string;
  label: string;
  revenue: number;
  netRevenue: number;
  refunds: number;
  bookings: number;
  tickets: number;
}

export interface NamedMetric {
  name: string;
  revenue: number;
  bookings: number;
  tickets: number;
}

export interface AdminDashboardResponse {
  window: {
    range: DateRangePreset;
    granularity: RevenueGranularity;
    startDate: string | null;
    endDate: string;
    timezone: string;
  };
  kpis: {
    totalRevenue: KpiMetric;
    totalBookings: KpiMetric;
    totalTicketsSold: KpiMetric;
    totalEvents: KpiMetric;
    upcomingEvents: KpiMetric;
    completedEvents: KpiMetric;
    cancelledBookings: KpiMetric;
    totalRegisteredUsers: KpiMetric;
    availableTickets: KpiMetric;
    averageBookingValue: KpiMetric;
  };
  summary: {
    grossBookingValue: number;
    confirmedPaymentRevenue: number;
    refundAmount: number;
    netRevenue: number;
    paidBookings: number;
    totalCapacity: number;
    occupancyPercent: number;
  };
  timeSeries: RevenuePoint[];
  revenueByEvent: NamedMetric[];
  revenueByTier: NamedMetric[];
  revenueByVenue: NamedMetric[];
  topEvents: NamedMetric[];
  upcomingEvents: Array<{
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    seatsAvailable: number;
    totalCapacity: number;
    imageUrl: string | null;
  }>;
  recentBookings: Array<{
    id: string;
    reference: string;
    customerName: string;
    customerEmail: string;
    eventName: string;
    venue: string;
    tickets: number;
    totalPrice: number;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    transactionId: string | null;
    bookedAt: string;
  }>;
}

export interface EventAnalyticsItem {
  id: string;
  eventCode: string;
  name: string;
  category: string;
  venue: string;
  venueAddress: string;
  googleMapsUrl: string | null;
  imageUrl: string | null;
  dateTime: string;
  startDate: string | null;
  endDate: string | null;
  seatingMode: 'SEAT_MAP' | 'TIER_ONLY';
  status: 'UPCOMING' | 'COMPLETED';
  totalShowtimes: number;
  totalCapacity: number;
  ticketsSold: number;
  availableTickets: number;
  bookingCount: number;
  confirmedBookings: number;
  cancelledBookings: number;
  grossBookingValue: number;
  confirmedRevenue: number;
  refundAmount: number;
  netRevenue: number;
  occupancyPercent: number;
  performance: 'STRONG' | 'STEADY' | 'SLOW' | 'NO_SALES';
}

export interface EventAnalyticsDetailResponse {
  event: {
    id: string;
    eventCode: string;
    name: string;
    description: string | null;
    category: string;
    venue: string;
    venueAddress: string;
    googleMapsUrl: string | null;
    dateTime: string;
    startDate: string | null;
    endDate: string | null;
    durationMinutes: number | null;
    seatingMode: 'SEAT_MAP' | 'TIER_ONLY';
    ticketPrice: number;
    images: Array<{ id: string; url: string; isCover: boolean }>;
    tiers: Array<{
      id: string;
      name: string;
      price: number;
      capacity: number;
      seatsAvailable: number;
    }>;
  };
  totals: {
    grossBookingValue: number;
    confirmedRevenue: number;
    refundTotal: number;
    netRevenue: number;
    totalBookings: number;
    confirmedBookings: number;
    cancelledBookings: number;
    paidBookings: number;
    ticketsSold: number;
    averageBookingValue: number;
    totalCapacity: number;
    availableTickets: number;
    occupancyPercent: number;
  };
  showtimes: Array<{
    id: string;
    dateTime: string;
    endsAt: string | null;
    label: string | null;
    totalSeats: number;
    availableSeats: number;
    bookedSeats: number;
    ticketsSold: number;
    bookings: number;
    revenue: number;
  }>;
  byTier: Array<{ name: string; ticketsSold: number; revenue: number; bookings: number }>;
  trends: Array<{ bucket: string; label: string; bookings: number; tickets: number; revenue: number }>;
  recentBookings: Array<{
    id: string;
    reference: string;
    customerName: string;
    customerEmail: string;
    tickets: number;
    totalPrice: number;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    transactionId: string | null;
    bookedAt: string;
  }>;
}

export interface VenueAnalyticsItem {
  venue: string;
  venueAddress: string;
  googleMapsUrl: string | null;
  eventCount: number;
  upcomingEvents: number;
  completedEvents: number;
  totalCapacity: number;
  ticketsSold: number;
  availableTickets: number;
  totalBookings: number;
  grossBookingValue: number;
  netRevenue: number;
  occupancyPercent: number;
  events: Array<{
    id: string;
    eventCode: string;
    name: string;
    category: string;
    status: string;
    occupancyPercent: number;
    netRevenue: number;
  }>;
}

export interface AdminBookingListItem {
  id: string;
  reference: string;
  customer: { id: string; name: string; email: string };
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    venueAddress: string;
    googleMapsUrl: string | null;
    dateTime: string;
  };
  showtime: { id: string; dateTime: string; endsAt: string | null; label: string | null };
  tier: { id: string; name: string; price: number } | null;
  tickets: number;
  seats: string[];
  totalAmount: number;
  refundAmount: number;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  transactionId: string | null;
  paymentMode: string | null;
  bookedAt: string;
  cancelledAt: string | null;
}

export interface AdminBookingDetail {
  id: string;
  reference: string;
  customer: { id: string; name: string; email: string };
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    venueAddress: string;
    googleMapsUrl: string | null;
    dateTime: string;
  };
  showtime: { id: string; dateTime: string; endsAt: string | null; label: string | null };
  tier: { id: string; name: string; price: number } | null;
  tickets: number;
  seats: Array<{
    id: string;
    label: string;
    rowLabel: string;
    seatNumber: number;
    price: number;
  }>;
  totalAmount: number;
  refundAmount: number | null;
  refundedAt: string | null;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  transaction: {
    transactionId: string | null;
    paymentMode: string | null;
    paymentDetails: string | null;
    transactionAt: string | null;
    amount: number;
    status: PaymentStatus;
  };
  bookedAt: string;
  cancelledAt: string | null;
}

export interface AdminTransactionItem {
  bookingId: string;
  transactionId: string;
  customer: { id: string; name: string; email: string };
  event: { id: string; name: string; eventCode: string };
  amount: number;
  refundAmount: number;
  refundedAt: string | null;
  paymentMode: string;
  paymentDetails: string | null;
  paymentStatus: PaymentStatus;
  bookingStatus: BookingStatus;
  timestamp: string;
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && String(v).trim() !== '') {
      sp.set(k, String(v).trim());
    }
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export async function fetchAdminDashboard(params: {
  range: DateRangePreset;
  granularity?: RevenueGranularity;
  startDate?: string;
  endDate?: string;
}): Promise<AdminDashboardResponse> {
  return apiFetch<AdminDashboardResponse>(`/admin/dashboard${toQueryString(params)}`);
}

export async function fetchEventAnalytics(params?: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<{ events: EventAnalyticsItem[]; pagination: PaginationMeta }> {
  return apiFetch<{ events: EventAnalyticsItem[]; pagination: PaginationMeta }>(
    `/admin/events/analytics${toQueryString(params ?? {})}`,
  );
}

export async function fetchEventAnalyticsDetail(
  eventId: string,
): Promise<EventAnalyticsDetailResponse> {
  return apiFetch<EventAnalyticsDetailResponse>(`/admin/events/${eventId}/analytics`);
}

export async function fetchVenueAnalytics(params?: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<{ venues: VenueAnalyticsItem[]; pagination: PaginationMeta }> {
  return apiFetch<{ venues: VenueAnalyticsItem[]; pagination: PaginationMeta }>(
    `/admin/venues/analytics${toQueryString(params ?? {})}`,
  );
}

export async function fetchAdminBookings(params: {
  page?: number;
  limit?: number;
  search?: string;
  eventId?: string;
  venue?: string;
  status?: BookingStatus;
  paymentStatus?: PaymentStatus;
  startDate?: string;
  endDate?: string;
}): Promise<{ bookings: AdminBookingListItem[]; pagination: PaginationMeta }> {
  return apiFetch(`/admin/bookings${toQueryString(params)}`);
}

export async function fetchAdminBookingDetail(bookingId: string): Promise<AdminBookingDetail> {
  const data = await apiFetch<{ booking: AdminBookingDetail }>(`/admin/bookings/${bookingId}`);
  return data.booking;
}

export async function fetchAdminTransactions(params: {
  page?: number;
  limit?: number;
  search?: string;
  eventId?: string;
  paymentStatus?: PaymentStatus;
  startDate?: string;
  endDate?: string;
}): Promise<{ transactions: AdminTransactionItem[]; pagination: PaginationMeta }> {
  return apiFetch(`/admin/transactions${toQueryString(params)}`);
}

export async function downloadAdminReportCsv(params: {
  type: ReportType;
  range?: DateRangePreset;
  granularity?: RevenueGranularity;
  startDate?: string;
  endDate?: string;
  search?: string;
  eventId?: string;
  venue?: string;
  status?: BookingStatus;
  paymentStatus?: PaymentStatus;
}): Promise<void> {
  const token = localStorage.getItem('tada_token');
  const baseUrl = import.meta.env.VITE_API_URL || '/api';
  const res = await fetch(`${baseUrl}/admin/reports/export${toQueryString(params)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] ?? `tada-${params.type}-report.csv`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
