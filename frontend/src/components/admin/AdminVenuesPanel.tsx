import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ExternalLink, MapPin, Search } from 'lucide-react';
import { fetchVenueAnalytics } from '../../api/admin';
import { useDebounce } from '../../hooks/useDebounce';
import { Input } from '../ui/input';
import { AdminPaginationFooter } from './AdminPaginationFooter';

const VENUES_PAGE_SIZE = 10;

export function AdminVenuesPanel() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search.trim(), 250);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'venues-analytics', page, debouncedSearch],
    queryFn: () =>
      fetchVenueAnalytics({
        page,
        limit: VENUES_PAGE_SIZE,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      }),
  });

  const venues = data?.venues ?? [];
  const pagination = data?.pagination;
  const maxRevenue = Math.max(...venues.map((v) => v.netRevenue), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search venue name or address..."
            className="h-9 pl-8 text-xs"
          />
        </div>
        {pagination && (
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {pagination.total} venues
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Failed to load venue analytics.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg border border-border bg-muted/40" />
          ))}
        </div>
      ) : venues.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No venue data matches your filter.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Venue</th>
                  <th className="px-4 py-3 text-right font-medium">Events</th>
                  <th className="px-4 py-3 text-right font-medium">Upcoming / Done</th>
                  <th className="px-4 py-3 text-right font-medium">Capacity</th>
                  <th className="px-4 py-3 text-right font-medium">Sold</th>
                  <th className="px-4 py-3 text-right font-medium">Occupancy</th>
                  <th className="px-4 py-3 text-right font-medium">Bookings</th>
                  <th className="px-4 py-3 text-right font-medium">Net Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {venues.map((venue) => (
                  <tr key={venue.venue} className="align-top hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2">
                        <MapPin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                          strokeWidth={1.75}
                        />
                        <div className="space-y-0.5">
                          <p className="font-semibold text-foreground">{venue.venue}</p>
                          <p className="text-muted-foreground">{venue.venueAddress}</p>
                          {venue.googleMapsUrl && (
                            <a
                              href={venue.googleMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                            >
                              Google Maps <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{venue.eventCount}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-muted-foreground">
                      {venue.upcomingEvents} / {venue.completedEvents}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{venue.totalCapacity}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{venue.ticketsSold}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {venue.occupancyPercent.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{venue.totalBookings}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-foreground">
                      ${venue.netRevenue.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="space-y-3 border-t border-border pt-5">
            <h2 className="text-sm font-semibold text-foreground">Revenue Comparison by Venue</h2>
            <div className="space-y-3">
              {venues.map((v) => {
                const pct = Math.max(v.netRevenue > 0 ? 3 : 0, (v.netRevenue / maxRevenue) * 100);
                return (
                  <div key={v.venue} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{v.venue}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        ${v.netRevenue.toFixed(2)} · {v.occupancyPercent.toFixed(1)}% occupancy
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {pagination && (
        <AdminPaginationFooter pagination={pagination} label="Venues" onPageChange={setPage} />
      )}
    </div>
  );
}
