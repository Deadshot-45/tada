import { Card } from '../../components/ui/card';

export function AdminEventsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading events" className="space-y-3">
      {Array.from({ length: count }, (_, idx) => (
        <Card
          key={idx}
          aria-hidden="true"
          className="flex flex-wrap items-center justify-between gap-4 p-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-16 shrink-0 animate-pulse rounded-lg bg-muted" />
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-4 w-44 animate-pulse rounded bg-muted" />
                <div className="h-4 w-16 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-3 w-36 animate-pulse rounded bg-muted" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-9 w-24 animate-pulse rounded-lg bg-muted" />
            <div className="h-8 w-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-8 w-16 animate-pulse rounded-lg bg-muted" />
          </div>
        </Card>
      ))}
    </div>
  );
}
