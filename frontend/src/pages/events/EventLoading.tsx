export interface EventLoadingProps {
  count?: number;
}

export function EventLoading({ count = 6 }: EventLoadingProps) {
  return (
    <div
      role="status"
      aria-label="Loading events"
      className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }, (_, idx) => (
        <article
          key={idx}
          aria-hidden="true"
          className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
        >
          <div className="relative aspect-[16/10] animate-pulse bg-muted">
            <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
              <div className="h-5 w-16 rounded-md bg-background/40" />
              <div className="h-5 w-16 rounded-full bg-background/40" />
            </div>
            <div className="absolute right-3 bottom-3 left-3 space-y-1.5">
              <div className="h-3 w-20 rounded bg-background/40" />
              <div className="h-5 w-3/4 rounded bg-background/40" />
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between p-4">
            <div className="space-y-2">
              <div className="h-3.5 w-32 animate-pulse rounded bg-muted" />
              <div className="h-4 w-48 animate-pulse rounded bg-muted" />
              <div className="h-3 w-full animate-pulse rounded bg-muted" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-muted" />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
              <div className="space-y-1.5">
                <div className="h-4 w-20 animate-pulse rounded bg-muted" />
                <div className="h-3 w-28 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-8 w-20 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export default EventLoading;
