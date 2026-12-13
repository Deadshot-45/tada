export function EventDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading event details" className="space-y-8 pb-12">
      <div aria-hidden="true" className="space-y-2">
        <div className="h-4 w-20 animate-pulse rounded bg-muted" />
        <div className="h-9 w-72 max-w-full animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
      </div>

      <div aria-hidden="true" className="grid gap-2 overflow-hidden rounded-2xl md:grid-cols-[1.45fr_1fr]">
        <div className="min-h-[260px] animate-pulse bg-muted sm:min-h-[340px]" />
        <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="min-h-[126px] animate-pulse bg-muted sm:min-h-[166px]" />
          ))}
        </div>
      </div>

      <div aria-hidden="true" className="grid gap-8 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-4">
          <div className="h-6 w-40 animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
          <div className="h-32 w-full animate-pulse rounded-2xl bg-muted" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-muted/60" />
      </div>
    </div>
  );
}
