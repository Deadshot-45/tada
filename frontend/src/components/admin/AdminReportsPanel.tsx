import { useState } from 'react';
import { AlertCircle, CheckCircle2, Download } from 'lucide-react';
import {
  downloadAdminReportCsv,
  type DateRangePreset,
  type ReportType,
} from '../../api/admin';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

const REPORT_DEFS: ReadonlyArray<{
  type: ReportType;
  title: string;
  description: string;
}> = [
  {
    type: 'revenue',
    title: 'Revenue Report',
    description: 'Period-by-period gross paid revenue, refunds, net revenue, bookings, and tickets sold.',
  },
  {
    type: 'events',
    title: 'Event Performance Report',
    description: 'Per-event capacity, tickets sold, occupancy %, showtime count, and revenue summary.',
  },
  {
    type: 'venues',
    title: 'Venue Performance Report',
    description: 'Cross-venue rollup comparing event count, occupancy %, bookings, and net revenue.',
  },
  {
    type: 'bookings',
    title: 'Bookings Report',
    description: 'Booking rows with customer details, showtimes, seats, booking status, and payment status.',
  },
  {
    type: 'transactions',
    title: 'Transactions Report',
    description: 'Payment ledger with transaction IDs, payment mode, status, refund amounts, and timestamps.',
  },
];

export function AdminReportsPanel() {
  const [range, setRange] = useState<DateRangePreset>('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [downloading, setDownloading] = useState<ReportType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleDownload = async (type: ReportType): Promise<void> => {
    setError(null);
    setSuccess(null);
    setDownloading(type);
    try {
      await downloadAdminReportCsv({
        type,
        range,
        ...(range === 'custom' && startDate ? { startDate } : {}),
        ...(range === 'custom' && endDate ? { endDate } : {}),
      });
      setSuccess(`Downloaded ${type} CSV report.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export report.');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">
        <label htmlFor="report-range" className="text-xs font-medium text-muted-foreground">
          Date Range
        </label>
        <select
          id="report-range"
          value={range}
          onChange={(e) => setRange(e.target.value as DateRangePreset)}
          className="h-9 rounded-md border border-input bg-background px-3 text-xs"
        >
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
          <option value="year">This year</option>
          <option value="all">All time</option>
          <option value="custom">Custom</option>
        </select>
        {range === 'custom' && (
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-36 text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-36 text-xs"
            />
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          {success}
        </div>
      )}

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {REPORT_DEFS.map((report) => (
          <div
            key={report.type}
            className="flex flex-wrap items-center justify-between gap-4 p-4"
          >
            <div className="max-w-xl space-y-0.5">
              <p className="text-sm font-semibold text-foreground">{report.title}</p>
              <p className="text-xs text-muted-foreground">{report.description}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={downloading !== null}
              onClick={() => void handleDownload(report.type)}
              className="gap-1.5 active:scale-[0.98]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {downloading === report.type ? 'Exporting...' : 'Export CSV'}
            </Button>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Exports require ADMIN authentication, neutralize spreadsheet formula injection, and omit passwords or sensitive credentials.
      </p>
    </div>
  );
}
