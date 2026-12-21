import { Prisma, type BookingStatus, type PaymentStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { buildPaginationMeta, resolvePaginationParams } from '../../lib/pagination.js';
import type {
  AdminBookingsQueryInput,
  AdminListPaginationInput,
  AdminReportExportInput,
  AdminTransactionsQueryInput,
  DateRangePreset,
  DateRangeQueryInput,
  RevenueGranularity,
} from './admin.schema.js';

export interface DateWindow {
  range: DateRangePreset;
  granularity: RevenueGranularity;
  startDate: Date | null;
  endDate: Date;
  previousStart: Date | null;
  previousEnd: Date | null;
}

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

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function toNumber(value: Prisma.Decimal | number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function isSuccessfulPayment(status: PaymentStatus): boolean {
  return status === 'SUCCESS' || status === 'PARTIALLY_REFUNDED';
}

export function computePercentChange(current: number, previous: number | null): number | null {
  if (previous === null) return null;
  if (previous === 0) return current > 0 ? 100 : 0;
  return roundMoney(((current - previous) / previous) * 100);
}

export function resolveDateWindow(input: DateRangeQueryInput, now = new Date()): DateWindow {
  const end = new Date(now);
  end.setUTCHours(23, 59, 59, 999);

  if (input.range === 'custom' && (input.startDate || input.endDate)) {
    const start = input.startDate ? new Date(input.startDate) : null;
    if (start) start.setUTCHours(0, 0, 0, 0);
    const customEnd = input.endDate ? new Date(input.endDate) : new Date(end);
    customEnd.setUTCHours(23, 59, 59, 999);
    const spanMs = start ? customEnd.getTime() - start.getTime() + 1 : null;
    const prevEnd = start ? new Date(start.getTime() - 1) : null;
    const prevStart = prevEnd && spanMs ? new Date(prevEnd.getTime() - spanMs + 1) : null;
    const granularity = input.granularity ?? (spanMs && spanMs > 120 * 86400000 ? 'monthly' : 'daily');
    return { range: 'custom', granularity, startDate: start, endDate: customEnd, previousStart: prevStart, previousEnd: prevEnd };
  }

  if (input.range === 'all') {
    return {
      range: 'all',
      granularity: input.granularity ?? 'monthly',
      startDate: null,
      endDate: end,
      previousStart: null,
      previousEnd: null,
    };
  }

  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  let days = 30;
  if (input.range === 'today') {
    days = 1;
  } else if (input.range === '7d') {
    days = 7;
    start.setUTCDate(start.getUTCDate() - 6);
  } else if (input.range === '90d') {
    days = 90;
    start.setUTCDate(start.getUTCDate() - 89);
  } else if (input.range === 'year') {
    start.setUTCMonth(0, 1);
    days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000));
  } else {
    days = 30;
    start.setUTCDate(start.getUTCDate() - 29);
  }

  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - days * 86400000 + 1);
  prevStart.setUTCHours(0, 0, 0, 0);

  const defaultGranularity: RevenueGranularity =
    input.range === 'year' ? 'monthly' : input.range === '90d' ? 'weekly' : 'daily';

  return {
    range: input.range,
    granularity: input.granularity ?? defaultGranularity,
    startDate: start,
    endDate: end,
    previousStart: prevStart,
    previousEnd: prevEnd,
  };
}

function getBucketKey(date: Date, granularity: RevenueGranularity): { key: string; label: string } {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');

  if (granularity === 'yearly') {
    return { key: `${y}`, label: `${y}` };
  }
  if (granularity === 'monthly') {
    const label = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    return { key: `${y}-${m}`, label };
  }
  if (granularity === 'weekly') {
    const monday = new Date(date);
    const day = monday.getUTCDay() || 7;
    monday.setUTCDate(monday.getUTCDate() - day + 1);
    const wm = String(monday.getUTCMonth() + 1).padStart(2, '0');
    const wd = String(monday.getUTCDate()).padStart(2, '0');
    const label = monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return { key: `${monday.getUTCFullYear()}-${wm}-${wd}`, label: `Wk ${label}` };
  }
  const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return { key: `${y}-${m}-${d}`, label };
}

export interface CalculableBooking {
  totalPrice: Prisma.Decimal | number | string;
  refundAmount: Prisma.Decimal | number | string | null;
  tickets: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  bookedAt: Date;
}

export interface FinancialTotals {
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
}

/**
 * Pure aggregation over Booking rows (one row per booking — no join duplication).
 * - Gross booking value sums all bookings.
 * - Confirmed payment revenue excludes PENDING and FAILED payments, and sums
 *   SUCCESS / PARTIALLY_REFUNDED bookings (refunded rows contribute to refundTotal).
 * - Net revenue = (SUCCESS + PARTIALLY_REFUNDED + REFUNDED totalPrice) - refundAmount.
 */
export function computeFinancialTotals(rows: CalculableBooking[]): FinancialTotals {
  let grossBookingValue = 0;
  let confirmedRevenue = 0;
  let receivedBeforeRefunds = 0;
  let refundTotal = 0;
  let confirmedBookings = 0;
  let cancelledBookings = 0;
  let paidBookings = 0;
  let ticketsSold = 0;

  for (const row of rows) {
    const amount = toNumber(row.totalPrice);
    const refund = toNumber(row.refundAmount);
    grossBookingValue += amount;

    if (row.status === 'CONFIRMED') {
      confirmedBookings += 1;
      ticketsSold += row.tickets;
    } else if (row.status === 'CANCELLED') {
      cancelledBookings += 1;
    }

    if (isSuccessfulPayment(row.paymentStatus)) {
      confirmedRevenue += amount;
      receivedBeforeRefunds += amount;
      paidBookings += 1;
      refundTotal += refund;
    } else if (row.paymentStatus === 'REFUNDED') {
      receivedBeforeRefunds += amount;
      refundTotal += refund > 0 ? refund : amount;
    }
  }

  const netRevenue = Math.max(0, receivedBeforeRefunds - refundTotal);
  return {
    grossBookingValue: roundMoney(grossBookingValue),
    confirmedRevenue: roundMoney(confirmedRevenue),
    refundTotal: roundMoney(refundTotal),
    netRevenue: roundMoney(netRevenue),
    totalBookings: rows.length,
    confirmedBookings,
    cancelledBookings,
    paidBookings,
    ticketsSold,
    averageBookingValue: paidBookings > 0 ? roundMoney(confirmedRevenue / paidBookings) : 0,
  };
}

function buildBookingDateWhere(startDate: Date | null, endDate: Date): Prisma.BookingWhereInput {
  if (!startDate) return { bookedAt: { lte: endDate } };
  return { bookedAt: { gte: startDate, lte: endDate } };
}

export async function getAdminDashboard(input: DateRangeQueryInput) {
  const now = new Date();
  const window = resolveDateWindow(input, now);

  const [currentBookings, previousBookings, events, totalUsers] = await Promise.all([
    prisma.booking.findMany({
      where: buildBookingDateWhere(window.startDate, window.endDate),
      select: {
        id: true,
        eventId: true,
        tierId: true,
        tickets: true,
        totalPrice: true,
        status: true,
        paymentStatus: true,
        refundAmount: true,
        bookedAt: true,
        transactionId: true,
        paymentMode: true,
        user: { select: { id: true, name: true, email: true } },
        event: { select: { id: true, name: true, eventCode: true, venue: true, category: true } },
        tier: { select: { id: true, name: true } },
      },
      orderBy: { bookedAt: 'desc' },
    }),
    window.previousStart && window.previousEnd
      ? prisma.booking.findMany({
          where: buildBookingDateWhere(window.previousStart, window.previousEnd),
          select: {
            totalPrice: true,
            refundAmount: true,
            tickets: true,
            status: true,
            paymentStatus: true,
            bookedAt: true,
          },
        })
      : Promise.resolve(null),
    prisma.event.findMany({
      select: {
        id: true,
        eventCode: true,
        name: true,
        venue: true,
        venueAddress: true,
        category: true,
        dateTime: true,
        startDate: true,
        endDate: true,
        totalSeats: true,
        seatsAvailable: true,
        ticketPrice: true,
        images: { orderBy: [{ isCover: 'desc' }, { createdAt: 'asc' }], take: 1, select: { url: true } },
        showtimeSlots: { select: { id: true, dateTime: true, seatsAvailable: true } },
      },
      orderBy: { dateTime: 'asc' },
    }),
    prisma.user.count(),
  ]);

  const currentTotals = computeFinancialTotals(currentBookings);
  const previousTotals = previousBookings ? computeFinancialTotals(previousBookings) : null;

  let upcomingEvents = 0;
  let completedEvents = 0;
  let totalAvailableTickets = 0;
  let totalCapacity = 0;

  for (const ev of events) {
    const endMarker = ev.endDate ?? ev.dateTime;
    if (endMarker > now) upcomingEvents += 1;
    else completedEvents += 1;
    const slotCount = Math.max(1, ev.showtimeSlots.length);
    totalCapacity += ev.totalSeats * slotCount;
    const avail = ev.showtimeSlots.length > 0
      ? ev.showtimeSlots.reduce((sum, s) => sum + s.seatsAvailable, 0)
      : ev.seatsAvailable;
    totalAvailableTickets += avail;
  }

  // Time-series buckets
  const bucketMap = new Map<string, RevenuePoint>();
  const eventMap = new Map<string, NamedMetric>();
  const tierMap = new Map<string, NamedMetric>();
  const venueMap = new Map<string, NamedMetric>();

  for (const b of currentBookings) {
    const { key, label } = getBucketKey(b.bookedAt, window.granularity);
    const point = bucketMap.get(key) ?? {
      bucket: key,
      label,
      revenue: 0,
      netRevenue: 0,
      refunds: 0,
      bookings: 0,
      tickets: 0,
    };
    const amount = toNumber(b.totalPrice);
    const refund = toNumber(b.refundAmount);
    point.bookings += 1;
    if (b.status === 'CONFIRMED') point.tickets += b.tickets;
    if (isSuccessfulPayment(b.paymentStatus)) {
      point.revenue = roundMoney(point.revenue + amount);
      point.refunds = roundMoney(point.refunds + refund);
      point.netRevenue = roundMoney(Math.max(0, point.netRevenue + amount - refund));
    } else if (b.paymentStatus === 'REFUNDED') {
      const refunded = refund > 0 ? refund : amount;
      point.refunds = roundMoney(point.refunds + refunded);
    }
    bucketMap.set(key, point);

    const addNamed = (map: Map<string, NamedMetric>, name: string) => {
      const entry = map.get(name) ?? { name, revenue: 0, bookings: 0, tickets: 0 };
      entry.bookings += 1;
      if (b.status === 'CONFIRMED') entry.tickets += b.tickets;
      if (isSuccessfulPayment(b.paymentStatus)) {
        entry.revenue = roundMoney(entry.revenue + Math.max(0, amount - refund));
      }
      map.set(name, entry);
    };

    addNamed(eventMap, b.event.name);
    addNamed(tierMap, b.tier?.name ?? 'General / Multi-Tier');
    addNamed(venueMap, b.event.venue);
  }

  const timeSeries = Array.from(bucketMap.values()).sort((a, b) => a.bucket.localeCompare(b.bucket));
  const sortDesc = (map: Map<string, NamedMetric>) =>
    Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);

  const revenueByEvent = sortDesc(eventMap);
  const revenueByTier = sortDesc(tierMap);
  const revenueByVenue = sortDesc(venueMap);

  const upcomingList = events
    .filter((ev) => (ev.endDate ?? ev.dateTime) > now)
    .slice(0, 5)
    .map((ev) => ({
      id: ev.id,
      eventCode: ev.eventCode,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      dateTime: ev.dateTime,
      seatsAvailable:
        ev.showtimeSlots.length > 0
          ? ev.showtimeSlots.reduce((sum, s) => sum + s.seatsAvailable, 0)
          : ev.seatsAvailable,
      totalCapacity: ev.totalSeats * Math.max(1, ev.showtimeSlots.length),
      imageUrl: ev.images[0]?.url ?? null,
    }));

  const recentBookings = currentBookings.slice(0, 8).map((b) => ({
    id: b.id,
    reference: b.id.slice(-8).toUpperCase(),
    customerName: b.user.name,
    customerEmail: b.user.email,
    eventName: b.event.name,
    venue: b.event.venue,
    tickets: b.tickets,
    totalPrice: toNumber(b.totalPrice),
    status: b.status,
    paymentStatus: b.paymentStatus,
    transactionId: b.transactionId,
    bookedAt: b.bookedAt,
  }));

  const kpi = (value: number, prev: number | null): KpiMetric => ({
    value,
    previousValue: prev,
    changePercent: computePercentChange(value, prev),
  });

  return {
    window: {
      range: window.range,
      granularity: window.granularity,
      startDate: window.startDate,
      endDate: window.endDate,
      timezone: 'UTC',
    },
    kpis: {
      totalRevenue: kpi(currentTotals.netRevenue, previousTotals?.netRevenue ?? null),
      totalBookings: kpi(currentTotals.totalBookings, previousTotals?.totalBookings ?? null),
      totalTicketsSold: kpi(currentTotals.ticketsSold, previousTotals?.ticketsSold ?? null),
      totalEvents: kpi(events.length, null),
      upcomingEvents: kpi(upcomingEvents, null),
      completedEvents: kpi(completedEvents, null),
      cancelledBookings: kpi(currentTotals.cancelledBookings, previousTotals?.cancelledBookings ?? null),
      totalRegisteredUsers: kpi(totalUsers, null),
      availableTickets: kpi(totalAvailableTickets, null),
      averageBookingValue: kpi(currentTotals.averageBookingValue, previousTotals?.averageBookingValue ?? null),
    },
    summary: {
      grossBookingValue: currentTotals.grossBookingValue,
      confirmedPaymentRevenue: currentTotals.confirmedRevenue,
      refundAmount: currentTotals.refundTotal,
      netRevenue: currentTotals.netRevenue,
      paidBookings: currentTotals.paidBookings,
      totalCapacity,
      occupancyPercent: totalCapacity > 0 ? roundMoney(((totalCapacity - totalAvailableTickets) / totalCapacity) * 100) : 0,
    },
    timeSeries,
    revenueByEvent: revenueByEvent.slice(0, 8),
    revenueByTier,
    revenueByVenue: revenueByVenue.slice(0, 8),
    topEvents: revenueByEvent.slice(0, 5),
    upcomingEvents: upcomingList,
    recentBookings,
  };
}

export async function getEventAnalyticsList() {
  const now = new Date();
  const [events, bookings] = await Promise.all([
    prisma.event.findMany({
      select: {
        id: true,
        eventCode: true,
        name: true,
        category: true,
        venue: true,
        venueAddress: true,
        googleMapsUrl: true,
        dateTime: true,
        startDate: true,
        endDate: true,
        totalSeats: true,
        seatsAvailable: true,
        ticketPrice: true,
        seatingMode: true,
        images: { orderBy: [{ isCover: 'desc' }, { createdAt: 'asc' }], take: 1, select: { url: true } },
        showtimeSlots: { select: { id: true, seatsAvailable: true } },
      },
      orderBy: { dateTime: 'desc' },
    }),
    prisma.booking.findMany({
      select: {
        eventId: true,
        tickets: true,
        totalPrice: true,
        refundAmount: true,
        status: true,
        paymentStatus: true,
        bookedAt: true,
      },
    }),
  ]);

  const bookingsByEvent = new Map<string, CalculableBooking[]>();
  for (const b of bookings) {
    const list = bookingsByEvent.get(b.eventId) ?? [];
    list.push(b);
    bookingsByEvent.set(b.eventId, list);
  }

  return events.map((ev) => {
    const totals = computeFinancialTotals(bookingsByEvent.get(ev.id) ?? []);
    const showtimeCount = Math.max(1, ev.showtimeSlots.length);
    const totalCapacity = ev.totalSeats * showtimeCount;
    const availableTickets =
      ev.showtimeSlots.length > 0
        ? ev.showtimeSlots.reduce((sum, s) => sum + s.seatsAvailable, 0)
        : ev.seatsAvailable;
    const occupancyPercent =
      totalCapacity > 0 ? roundMoney((totals.ticketsSold / totalCapacity) * 100) : 0;
    const status = (ev.endDate ?? ev.dateTime) > now ? 'UPCOMING' : 'COMPLETED';
    const performance =
      occupancyPercent >= 75
        ? 'STRONG'
        : occupancyPercent >= 40
          ? 'STEADY'
          : totals.totalBookings > 0
            ? 'SLOW'
            : 'NO_SALES';

    return {
      id: ev.id,
      eventCode: ev.eventCode,
      name: ev.name,
      category: ev.category,
      venue: ev.venue,
      venueAddress: ev.venueAddress,
      googleMapsUrl: ev.googleMapsUrl,
      imageUrl: ev.images[0]?.url ?? null,
      dateTime: ev.dateTime,
      startDate: ev.startDate,
      endDate: ev.endDate,
      seatingMode: ev.seatingMode,
      status,
      totalShowtimes: ev.showtimeSlots.length,
      totalCapacity,
      ticketsSold: totals.ticketsSold,
      availableTickets,
      bookingCount: totals.totalBookings,
      confirmedBookings: totals.confirmedBookings,
      cancelledBookings: totals.cancelledBookings,
      grossBookingValue: totals.grossBookingValue,
      confirmedRevenue: totals.confirmedRevenue,
      refundAmount: totals.refundTotal,
      netRevenue: totals.netRevenue,
      occupancyPercent,
      performance,
    };
  });
}

export async function getEventAnalyticsDetail(eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      images: { orderBy: [{ isCover: 'desc' }, { createdAt: 'asc' }] },
      showtimeSlots: { orderBy: { dateTime: 'asc' } },
      ticketTiers: { orderBy: { sortOrder: 'asc' } },
    },
  });
  if (!event) {
    throw new AppError(404, 'Event not found');
  }

  const bookings = await prisma.booking.findMany({
    where: { eventId },
    select: {
      id: true,
      showtimeId: true,
      tierId: true,
      tickets: true,
      totalPrice: true,
      refundAmount: true,
      status: true,
      paymentStatus: true,
      bookedAt: true,
      transactionId: true,
      paymentMode: true,
      user: { select: { id: true, name: true, email: true } },
      tier: { select: { id: true, name: true } },
      bookedSeats: {
        select: {
          seat: { select: { id: true, rowLabel: true, seatNumber: true, tier: { select: { name: true } } } },
        },
      },
    },
    orderBy: { bookedAt: 'desc' },
  });

  const totals = computeFinancialTotals(bookings);
  const showtimeCount = Math.max(1, event.showtimeSlots.length);
  const totalCapacity = event.totalSeats * showtimeCount;
  const availableTickets =
    event.showtimeSlots.length > 0
      ? event.showtimeSlots.reduce((sum, s) => sum + s.seatsAvailable, 0)
      : event.seatsAvailable;

  const showtimeAnalytics = event.showtimeSlots.map((slot) => {
    const slotBookings = bookings.filter((b) => b.showtimeId === slot.id);
    const slotTotals = computeFinancialTotals(slotBookings);
    const bookedSeatsCount = Math.max(0, event.totalSeats - slot.seatsAvailable);
    return {
      id: slot.id,
      dateTime: slot.dateTime,
      endsAt: slot.endsAt,
      label: slot.label,
      totalSeats: event.totalSeats,
      availableSeats: slot.seatsAvailable,
      bookedSeats: bookedSeatsCount,
      ticketsSold: slotTotals.ticketsSold,
      bookings: slotTotals.totalBookings,
      revenue: slotTotals.netRevenue,
    };
  });

  const tierMap = new Map<string, { name: string; ticketsSold: number; revenue: number; bookings: number }>();
  const trendMap = new Map<string, { bucket: string; label: string; bookings: number; tickets: number; revenue: number }>();

  for (const b of bookings) {
    const tierName = b.tier?.name ?? b.bookedSeats[0]?.seat.tier?.name ?? 'General';
    const tierEntry = tierMap.get(tierName) ?? { name: tierName, ticketsSold: 0, revenue: 0, bookings: 0 };
    tierEntry.bookings += 1;
    if (b.status === 'CONFIRMED') tierEntry.ticketsSold += b.tickets;
    if (isSuccessfulPayment(b.paymentStatus)) {
      tierEntry.revenue = roundMoney(tierEntry.revenue + Math.max(0, toNumber(b.totalPrice) - toNumber(b.refundAmount)));
    }
    tierMap.set(tierName, tierEntry);

    const { key, label } = getBucketKey(b.bookedAt, 'daily');
    const trend = trendMap.get(key) ?? { bucket: key, label, bookings: 0, tickets: 0, revenue: 0 };
    trend.bookings += 1;
    if (b.status === 'CONFIRMED') trend.tickets += b.tickets;
    if (isSuccessfulPayment(b.paymentStatus)) {
      trend.revenue = roundMoney(trend.revenue + Math.max(0, toNumber(b.totalPrice) - toNumber(b.refundAmount)));
    }
    trendMap.set(key, trend);
  }

  return {
    event: {
      id: event.id,
      eventCode: event.eventCode,
      name: event.name,
      description: event.description,
      category: event.category,
      venue: event.venue,
      venueAddress: event.venueAddress,
      googleMapsUrl: event.googleMapsUrl,
      dateTime: event.dateTime,
      startDate: event.startDate,
      endDate: event.endDate,
      durationMinutes: event.durationMinutes,
      seatingMode: event.seatingMode,
      ticketPrice: toNumber(event.ticketPrice),
      images: event.images.map((img) => ({ id: img.id, url: img.url, isCover: img.isCover })),
      tiers: event.ticketTiers.map((t) => ({
        id: t.id,
        name: t.name,
        price: toNumber(t.price),
        capacity: t.capacity,
        seatsAvailable: t.seatsAvailable,
      })),
    },
    totals: {
      ...totals,
      totalCapacity,
      availableTickets,
      occupancyPercent: totalCapacity > 0 ? roundMoney((totals.ticketsSold / totalCapacity) * 100) : 0,
    },
    showtimes: showtimeAnalytics,
    byTier: Array.from(tierMap.values()).sort((a, b) => b.revenue - a.revenue),
    trends: Array.from(trendMap.values()).sort((a, b) => a.bucket.localeCompare(b.bucket)),
    recentBookings: bookings.slice(0, 10).map((b) => ({
      id: b.id,
      reference: b.id.slice(-8).toUpperCase(),
      customerName: b.user.name,
      customerEmail: b.user.email,
      tickets: b.tickets,
      totalPrice: toNumber(b.totalPrice),
      status: b.status,
      paymentStatus: b.paymentStatus,
      transactionId: b.transactionId,
      bookedAt: b.bookedAt,
    })),
  };
}

export async function getVenueAnalytics() {
  const events = await getEventAnalyticsList();
  const venueMap = new Map<
    string,
    {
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
      events: Array<{ id: string; eventCode: string; name: string; category: string; status: string; occupancyPercent: number; netRevenue: number }>;
    }
  >();

  for (const ev of events) {
    const key = ev.venue.trim().toLowerCase();
    const entry = venueMap.get(key) ?? {
      venue: ev.venue,
      venueAddress: ev.venueAddress,
      googleMapsUrl: ev.googleMapsUrl,
      eventCount: 0,
      upcomingEvents: 0,
      completedEvents: 0,
      totalCapacity: 0,
      ticketsSold: 0,
      availableTickets: 0,
      totalBookings: 0,
      grossBookingValue: 0,
      netRevenue: 0,
      events: [],
    };
    entry.eventCount += 1;
    if (ev.status === 'UPCOMING') entry.upcomingEvents += 1;
    else entry.completedEvents += 1;
    entry.totalCapacity += ev.totalCapacity;
    entry.ticketsSold += ev.ticketsSold;
    entry.availableTickets += ev.availableTickets;
    entry.totalBookings += ev.bookingCount;
    entry.grossBookingValue = roundMoney(entry.grossBookingValue + ev.grossBookingValue);
    entry.netRevenue = roundMoney(entry.netRevenue + ev.netRevenue);
    if (!entry.googleMapsUrl && ev.googleMapsUrl) entry.googleMapsUrl = ev.googleMapsUrl;
    entry.events.push({
      id: ev.id,
      eventCode: ev.eventCode,
      name: ev.name,
      category: ev.category,
      status: ev.status,
      occupancyPercent: ev.occupancyPercent,
      netRevenue: ev.netRevenue,
    });
    venueMap.set(key, entry);
  }

  return Array.from(venueMap.values())
    .map((v) => ({
      ...v,
      occupancyPercent: v.totalCapacity > 0 ? roundMoney((v.ticketsSold / v.totalCapacity) * 100) : 0,
    }))
    .sort((a, b) => b.netRevenue - a.netRevenue);
}

export async function getEventAnalyticsListPaginated(query: AdminListPaginationInput) {
  const allEvents = await getEventAnalyticsList();
  const term = query.search?.trim().toLowerCase();
  const filtered = term
    ? allEvents.filter(
        (ev) =>
          ev.name.toLowerCase().includes(term) ||
          ev.eventCode.toLowerCase().includes(term) ||
          ev.venue.toLowerCase().includes(term),
      )
    : allEvents;
  const { page, limit, skip } = resolvePaginationParams(query, 10);
  return {
    events: filtered.slice(skip, skip + limit),
    pagination: buildPaginationMeta(filtered.length, page, limit),
  };
}

export async function getVenueAnalyticsPaginated(query: AdminListPaginationInput) {
  const allVenues = await getVenueAnalytics();
  const term = query.search?.trim().toLowerCase();
  const filtered = term
    ? allVenues.filter(
        (v) =>
          v.venue.toLowerCase().includes(term) ||
          v.venueAddress.toLowerCase().includes(term),
      )
    : allVenues;
  const { page, limit, skip } = resolvePaginationParams(query, 10);
  return {
    venues: filtered.slice(skip, skip + limit),
    pagination: buildPaginationMeta(filtered.length, page, limit),
  };
}

function buildAdminBookingsWhere(filters: AdminBookingsQueryInput): Prisma.BookingWhereInput {
  const where: Prisma.BookingWhereInput = {};
  if (filters.bookingId) where.id = { contains: filters.bookingId, mode: 'insensitive' };
  if (filters.eventId) where.eventId = filters.eventId;
  if (filters.showtimeId) where.showtimeId = filters.showtimeId;
  if (filters.tierId) where.tierId = filters.tierId;
  if (filters.transactionId) where.transactionId = { contains: filters.transactionId, mode: 'insensitive' };
  if (filters.status) where.status = filters.status;
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
  if (filters.venue) {
    where.event = { venue: { contains: filters.venue, mode: 'insensitive' } };
  }
  if (filters.startDate || filters.endDate) {
    const start = filters.startDate ? new Date(filters.startDate) : undefined;
    const end = filters.endDate ? new Date(filters.endDate) : undefined;
    if (start) start.setUTCHours(0, 0, 0, 0);
    if (end) end.setUTCHours(23, 59, 59, 999);
    where.bookedAt = {
      ...(start ? { gte: start } : {}),
      ...(end ? { lte: end } : {}),
    };
  }
  if (filters.search) {
    where.OR = [
      { id: { contains: filters.search, mode: 'insensitive' } },
      { transactionId: { contains: filters.search, mode: 'insensitive' } },
      { user: { name: { contains: filters.search, mode: 'insensitive' } } },
      { user: { email: { contains: filters.search, mode: 'insensitive' } } },
      { event: { name: { contains: filters.search, mode: 'insensitive' } } },
    ];
  }
  return where;
}

const adminBookingSelect = {
  id: true,
  tickets: true,
  totalPrice: true,
  refundAmount: true,
  refundedAt: true,
  status: true,
  paymentStatus: true,
  bookedAt: true,
  cancelledAt: true,
  transactionId: true,
  paymentMode: true,
  paymentDetails: true,
  transactionAt: true,
  user: { select: { id: true, name: true, email: true } },
  event: {
    select: {
      id: true,
      eventCode: true,
      name: true,
      venue: true,
      venueAddress: true,
      googleMapsUrl: true,
      dateTime: true,
      ticketPrice: true,
    },
  },
  showtime: { select: { id: true, dateTime: true, endsAt: true, label: true } },
  tier: { select: { id: true, name: true, price: true } },
  bookedSeats: {
    select: {
      id: true,
      seat: { select: { id: true, rowLabel: true, seatNumber: true, price: true } },
    },
  },
} satisfies Prisma.BookingSelect;

export async function listAdminBookings(filters: AdminBookingsQueryInput) {
  const where = buildAdminBookingsWhere(filters);
  const { page, limit, skip } = resolvePaginationParams(filters, 15);

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      select: adminBookingSelect,
      orderBy: { bookedAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    bookings: rows.map((b) => ({
      id: b.id,
      reference: b.id.slice(-8).toUpperCase(),
      customer: b.user,
      event: b.event,
      showtime: b.showtime,
      tier: b.tier ? { id: b.tier.id, name: b.tier.name, price: toNumber(b.tier.price) } : null,
      tickets: b.tickets,
      seats: b.bookedSeats.map((bs) => `${bs.seat.rowLabel}${bs.seat.seatNumber}`),
      totalAmount: toNumber(b.totalPrice),
      refundAmount: toNumber(b.refundAmount),
      bookingStatus: b.status,
      paymentStatus: b.paymentStatus,
      transactionId: b.transactionId,
      paymentMode: b.paymentMode,
      bookedAt: b.bookedAt,
      cancelledAt: b.cancelledAt,
    })),
    pagination: buildPaginationMeta(total, page, limit),
  };
}

export async function getAdminBookingDetail(bookingId: string) {
  const b = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: adminBookingSelect,
  });
  if (!b) {
    throw new AppError(404, 'Booking not found');
  }
  return {
    id: b.id,
    reference: b.id.slice(-8).toUpperCase(),
    customer: b.user,
    event: b.event,
    showtime: b.showtime,
    tier: b.tier ? { id: b.tier.id, name: b.tier.name, price: toNumber(b.tier.price) } : null,
    tickets: b.tickets,
    seats: b.bookedSeats.map((bs) => ({
      id: bs.seat.id,
      label: `${bs.seat.rowLabel}${bs.seat.seatNumber}`,
      rowLabel: bs.seat.rowLabel,
      seatNumber: bs.seat.seatNumber,
      price: toNumber(bs.seat.price ?? b.event.ticketPrice),
    })),
    totalAmount: toNumber(b.totalPrice),
    refundAmount: b.refundAmount !== null ? toNumber(b.refundAmount) : null,
    refundedAt: b.refundedAt,
    bookingStatus: b.status,
    paymentStatus: b.paymentStatus,
    transaction: {
      transactionId: b.transactionId,
      paymentMode: b.paymentMode,
      paymentDetails: b.paymentDetails,
      transactionAt: b.transactionAt,
      amount: toNumber(b.totalPrice),
      status: b.paymentStatus,
    },
    bookedAt: b.bookedAt,
    cancelledAt: b.cancelledAt,
  };
}

export async function listAdminTransactions(filters: AdminTransactionsQueryInput) {
  const where: Prisma.BookingWhereInput = {};
  if (filters.eventId) where.eventId = filters.eventId;
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
  if (filters.startDate || filters.endDate) {
    const start = filters.startDate ? new Date(filters.startDate) : undefined;
    const end = filters.endDate ? new Date(filters.endDate) : undefined;
    if (start) start.setUTCHours(0, 0, 0, 0);
    if (end) end.setUTCHours(23, 59, 59, 999);
    where.bookedAt = {
      ...(start ? { gte: start } : {}),
      ...(end ? { lte: end } : {}),
    };
  }
  if (filters.search) {
    where.OR = [
      { transactionId: { contains: filters.search, mode: 'insensitive' } },
      { id: { contains: filters.search, mode: 'insensitive' } },
      { user: { name: { contains: filters.search, mode: 'insensitive' } } },
      { user: { email: { contains: filters.search, mode: 'insensitive' } } },
    ];
  }

  const { page, limit, skip } = resolvePaginationParams(filters, 15);
  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      select: {
        id: true,
        transactionId: true,
        paymentMode: true,
        paymentDetails: true,
        paymentStatus: true,
        status: true,
        totalPrice: true,
        refundAmount: true,
        refundedAt: true,
        transactionAt: true,
        bookedAt: true,
        user: { select: { id: true, name: true, email: true } },
        event: { select: { id: true, name: true, eventCode: true } },
      },
      orderBy: [{ transactionAt: 'desc' }, { bookedAt: 'desc' }],
      skip,
      take: limit,
    }),
  ]);

  return {
    transactions: rows.map((row) => ({
      bookingId: row.id,
      transactionId: row.transactionId ?? 'N/A',
      customer: row.user,
      event: row.event,
      amount: toNumber(row.totalPrice),
      refundAmount: row.refundAmount !== null ? toNumber(row.refundAmount) : 0,
      refundedAt: row.refundedAt,
      paymentMode: row.paymentMode ?? 'UNKNOWN',
      paymentDetails: row.paymentDetails,
      paymentStatus: row.paymentStatus,
      bookingStatus: row.status,
      timestamp: row.transactionAt ?? row.bookedAt,
    })),
    pagination: buildPaginationMeta(total, page, limit),
  };
}

/** Neutralizes CSV formula injection and escapes RFC 4180 fields. */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export async function exportAdminReportCsv(input: AdminReportExportInput): Promise<{
  filename: string;
  csv: string;
}> {
  const stamp = new Date().toISOString().slice(0, 10);

  if (input.type === 'events') {
    const events = await getEventAnalyticsList();
    return {
      filename: `tada-events-report-${stamp}.csv`,
      csv: toCsv(
        ['Event Code', 'Event Name', 'Category', 'Venue', 'Address', 'Status', 'Showtimes', 'Capacity', 'Tickets Sold', 'Available', 'Occupancy %', 'Bookings', 'Cancelled', 'Gross Value', 'Confirmed Revenue', 'Net Revenue'],
        events.map((e) => [
          e.eventCode, e.name, e.category, e.venue, e.venueAddress, e.status,
          e.totalShowtimes, e.totalCapacity, e.ticketsSold, e.availableTickets,
          e.occupancyPercent, e.bookingCount, e.cancelledBookings,
          e.grossBookingValue, e.confirmedRevenue, e.netRevenue,
        ]),
      ),
    };
  }

  if (input.type === 'venues') {
    const venues = await getVenueAnalytics();
    return {
      filename: `tada-venues-report-${stamp}.csv`,
      csv: toCsv(
        ['Venue', 'Address', 'Events', 'Upcoming', 'Completed', 'Capacity', 'Tickets Sold', 'Occupancy %', 'Total Bookings', 'Gross Value', 'Net Revenue'],
        venues.map((v) => [
          v.venue, v.venueAddress, v.eventCount, v.upcomingEvents, v.completedEvents,
          v.totalCapacity, v.ticketsSold, v.occupancyPercent, v.totalBookings,
          v.grossBookingValue, v.netRevenue,
        ]),
      ),
    };
  }

  if (input.type === 'revenue') {
    const dashboard = await getAdminDashboard(input);
    return {
      filename: `tada-revenue-report-${stamp}.csv`,
      csv: toCsv(
        ['Period', 'Label', 'Gross Paid Revenue', 'Refunds', 'Net Revenue', 'Bookings', 'Tickets Sold'],
        dashboard.timeSeries.map((p) => [p.bucket, p.label, p.revenue, p.refunds, p.netRevenue, p.bookings, p.tickets]),
      ),
    };
  }

  if (input.type === 'transactions') {
    const data = await listAdminTransactions({
      page: 1,
      limit: 100,
      search: input.search,
      eventId: input.eventId,
      paymentStatus: input.paymentStatus,
      startDate: input.startDate,
      endDate: input.endDate,
    });
    return {
      filename: `tada-transactions-report-${stamp}.csv`,
      csv: toCsv(
        ['Transaction ID', 'Booking ID', 'Customer', 'Email', 'Event', 'Amount', 'Refund Amount', 'Payment Mode', 'Payment Status', 'Booking Status', 'Timestamp'],
        data.transactions.map((t) => [
          t.transactionId, t.bookingId, t.customer.name, t.customer.email, t.event.name,
          t.amount, t.refundAmount, t.paymentMode, t.paymentStatus, t.bookingStatus,
          t.timestamp.toISOString(),
        ]),
      ),
    };
  }

  const data = await listAdminBookings({
    page: 1,
    limit: 100,
    search: input.search,
    eventId: input.eventId,
    venue: input.venue,
    status: input.status,
    paymentStatus: input.paymentStatus,
    startDate: input.startDate,
    endDate: input.endDate,
  });
  return {
    filename: `tada-bookings-report-${stamp}.csv`,
    csv: toCsv(
      ['Booking ID', 'Reference', 'Customer', 'Email', 'Event', 'Venue', 'Showtime', 'Tier', 'Tickets', 'Seats', 'Total Amount', 'Booking Status', 'Payment Status', 'Transaction ID', 'Payment Mode', 'Booked At'],
      data.bookings.map((b) => [
        b.id, b.reference, b.customer.name, b.customer.email, b.event.name, b.event.venue,
        b.showtime.dateTime.toISOString(), b.tier?.name ?? 'General', b.tickets,
        b.seats.join(' '), b.totalAmount, b.bookingStatus, b.paymentStatus,
        b.transactionId ?? '', b.paymentMode ?? '', b.bookedAt.toISOString(),
      ]),
    ),
  };
}
