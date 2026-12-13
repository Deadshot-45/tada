export function EventBookingSkeleton() {
  return (
    <div role="status" aria-label="Loading booking options" className="space-y-6 pb-14">
      <div aria-hidden="true" className="flex flex-wrap items-center gap-4 border-b border-border pb-5">
        <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
        <div className="h-16 w-12 animate-pulse rounded-lg bg-muted" />
        <div className="space-y-2">
          <div className="h-6 w-56 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-40 animate-pulse rounded bg-muted" />
        </div>
      </div>

      <div aria-hidden="true" className="flex items-center gap-2 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-14 w-14 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>

      <div aria-hidden="true" className="flex flex-wrap gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-8 w-24 animate-pulse rounded-full bg-muted" />
        ))}
      </div>

      <div aria-hidden="true" className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div className="h-5 w-44 animate-pulse rounded bg-muted" />
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        </div>
        <div className="flex flex-wrap gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 w-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-48 w-full animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
