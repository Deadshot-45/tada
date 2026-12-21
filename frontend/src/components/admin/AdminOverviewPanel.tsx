import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CircleDollarSign,
  Minus,
  ReceiptText,
  Ticket,
  TicketCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  fetchAdminDashboard,
  type DateRangePreset,
  type KpiMetric,
  type RevenueGranularity,
} from '../../api/admin';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { BreakdownBars, TimeSeriesChart } from './AdminCharts';
import { BookingStatusBadge, PaymentStatusBadge } from './AdminStatusBadge';

const RANGE_OPTIONS: ReadonlyArray<{ id: DateRangePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: 'year', label: 'Year' },
  { id: 'all', label: 'All' },
  { id: 'custom', label: 'Custom' },
];

const GRANULARITY_OPTIONS: ReadonlyArray<{ id: RevenueGranularity; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

function TrendIndicator({ metric, invert }: { metric: KpiMetric; invert?: boolean }) {
  if (metric.changePercent === null) {
    return <span className="font-mono text-[10px] text-muted-foreground">Live total</span>;
  }
  const pct = metric.changePercent;
  const isPositive = pct > 0;
  const isGood = invert ? !isPositive : isPositive;
  if (pct === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-muted-foreground">
        <Minus className="h-3 w-3" strokeWidth={1.75} /> 0%
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-mono text-[10px] font-medium ${
        isGood ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
      }`}
    >
      {isPositive ? (
        <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} />
      ) : (
        <ArrowDownRight className="h-3 w-3" strokeWidth={1.75} />
      )}
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

interface AdminOverviewPanelProps {
  onOpenBookings: () => void;
  onOpenEvents: () => void;
  onOpenCreate: () => void;
}

export function AdminOverviewPanel({
  onOpenBookings,
  onOpenEvents,
  onOpenCreate,
}: AdminOverviewPanelProps) {
  const [range, setRange] = useState<DateRangePreset>('30d');
  const [granularity, setGranularity] = useState<RevenueGranularity | undefined>(undefined);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [chartMetric, setChartMetric] = useState<'netRevenue' | 'bookings'>('netRevenue');
  const [breakdownTab, setBreakdownTab] = useState<'event' | 'tier' | 'venue'>('event');

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'dashboard', range, granularity, customStart, customEnd],
    queryFn: () =>
      fetchAdminDashboard({
        range,
        ...(granularity ? { granularity } : {}),
        ...(range === 'custom' && customStart ? { startDate: customStart } : {}),
        ...(range === 'custom' && customEnd ? { endDate: customEnd } : {}),
      }),
  });

  const kpiCards: Array<{
    label: string;
    metric: KpiMetric;
    format: (v: number) => string;
    icon: typeof CircleDollarSign;
    invert?: boolean;
  }> = data
    ? [
        { label: 'Net Revenue', metric: data.kpis.totalRevenue, format: (v) => `$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: CircleDollarSign },
        { label: 'Total Bookings', metric: data.kpis.totalBookings, format: (v) => v.toLocaleString(), icon: ReceiptText },
        { label: 'Tickets Sold', metric: data.kpis.totalTicketsSold, format: (v) => v.toLocaleString(), icon: TicketCheck },
        { label: 'Avg Booking Value', metric: data.kpis.averageBookingValue, format: (v) => `$${v.toFixed(2)}`, icon: CircleDollarSign },
        { label: 'Cancelled Bookings', metric: data.kpis.cancelledBookings, format: (v) => v.toLocaleString(), icon: XCircle, invert: true },
        { label: 'Total Events', metric: data.kpis.totalEvents, format: (v) => v.toLocaleString(), icon: CalendarDays },
        { label: 'Upcoming Events', metric: data.kpis.upcomingEvents, format: (v) => v.toLocaleString(), icon: CalendarClock },
        { label: 'Completed Events', metric: data.kpis.completedEvents, format: (v) => v.toLocaleString(), icon: CalendarCheck },
        { label: 'Registered Users', metric: data.kpis.totalRegisteredUsers, format: (v) => v.toLocaleString(), icon: Users },
        { label: 'Available Tickets', metric: data.kpis.availableTickets, format: (v) => v.toLocaleString(), icon: Ticket },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Range & Granularity Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.98] ${
                range === opt.id
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {range === 'custom' && (
            <div className="flex items-center gap-2">
              <Input
                type="date"
                aria-label="Custom start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="date"
                aria-label="Custom end date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-8 w-36 text-xs"
              />
            </div>
          )}
          <select
            aria-label="Revenue granularity"
            value={granularity ?? data?.window.granularity ?? 'daily'}
            onChange={(e) => setGranularity(e.target.value as RevenueGranularity)}
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
          >
            {GRANULARITY_OPTIONS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>Failed to load dashboard analytics from the server.</span>
        </div>
      )}

      {/* 10 KPI Grid — hairline separated, anti-card clutter */}
      <section aria-label="Key performance indicators">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="space-y-3 bg-card p-4">
                <div className="h-3 w-24 animate-pulse rounded bg-muted" />
                <div className="h-7 w-20 animate-pulse rounded bg-muted" />
                <div className="h-3 w-12 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
            {kpiCards.map(({ label, metric, format: fmt, icon: Icon, invert }) => (
              <div key={label} className="flex flex-col justify-between gap-2 bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <p className="font-mono text-xl font-semibold tabular-nums tracking-tight text-foreground">
                  {fmt(metric.value)}
                </p>
                <TrendIndicator metric={metric} invert={invert} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Revenue & Breakdown Grid */}
      {data && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <section className="min-w-0 space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  {chartMetric === 'netRevenue' ? 'Revenue Over Time' : 'Bookings Over Time'}
                </h2>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                  <span>Gross ${data.summary.grossBookingValue.toFixed(2)}</span>
                  <span>· Confirmed ${data.summary.confirmedPaymentRevenue.toFixed(2)}</span>
                  <span>· Refunds ${data.summary.refundAmount.toFixed(2)}</span>
                  <span>· Occupancy {data.summary.occupancyPercent.toFixed(1)}%</span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1 rounded-md border border-border p-0.5">
                <button
                  type="button"
                  onClick={() => setChartMetric('netRevenue')}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    chartMetric === 'netRevenue'
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Revenue
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric('bookings')}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    chartMetric === 'bookings'
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Bookings
                </button>
              </div>
            </div>
            <TimeSeriesChart data={data.timeSeries} metric={chartMetric} />
          </section>

          <section className="min-w-0 space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="whitespace-nowrap text-sm font-semibold text-foreground">
                Revenue Breakdown
              </h2>
              <div className="flex shrink-0 items-center gap-1 text-xs">
                {(['event', 'tier', 'venue'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setBreakdownTab(tab)}
                    className={`rounded px-2 py-1 capitalize transition-colors ${
                      breakdownTab === tab
                        ? 'bg-muted font-medium text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            <BreakdownBars
              items={
                breakdownTab === 'event'
                  ? data.revenueByEvent
                  : breakdownTab === 'tier'
                    ? data.revenueByTier
                    : data.revenueByVenue
              }
              emptyLabel={`No ${breakdownTab} revenue recorded yet.`}
            />
          </section>
        </div>
      )}

      {/* Recent Bookings & Upcoming Events */}
      {data && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section className="min-w-0 space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Recent Bookings</h2>
              <Button type="button" variant="ghost" size="sm" onClick={onOpenBookings}>
                View all
              </Button>
            </div>
            {data.recentBookings.length === 0 ? (
              <p className="py-6 text-xs text-muted-foreground">
                No bookings recorded in this period.
              </p>
            ) : (
              <div className="divide-y divide-border overflow-x-auto">
                {data.recentBookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {b.customerName}{' '}
                        <span className="font-mono text-muted-foreground">#{b.reference}</span>
                      </p>
                      <p className="truncate text-muted-foreground">
                        {b.eventName} · {b.tickets} tix
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <BookingStatusBadge status={b.status} />
                      <PaymentStatusBadge status={b.paymentStatus} />
                      <span className="min-w-16 text-right font-mono font-semibold tabular-nums text-foreground">
                        ${b.totalPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="min-w-0 space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Upcoming Events</h2>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" onClick={onOpenEvents}>
                  Events
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={onOpenCreate}>
                  New
                </Button>
              </div>
            </div>
            {data.upcomingEvents.length === 0 ? (
              <p className="py-6 text-xs text-muted-foreground">No upcoming events scheduled.</p>
            ) : (
              <div className="divide-y divide-border">
                {data.upcomingEvents.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{ev.name}</p>
                      <p className="truncate text-muted-foreground">
                        {ev.venue} · {format(new Date(ev.dateTime), 'MMM d, yyyy')}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                      {ev.seatsAvailable}/{ev.totalCapacity} open
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
