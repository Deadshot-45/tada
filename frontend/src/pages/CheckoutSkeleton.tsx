export function CheckoutSkeleton() {
  return (
    <div role="status" aria-label="Loading checkout" className="mx-auto max-w-2xl space-y-6 pb-14">
      <div aria-hidden="true" className="flex items-center gap-3">
        <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
        <div className="space-y-2">
          <div className="h-6 w-32 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-56 animate-pulse rounded bg-muted" />
        </div>
      </div>

      <div aria-hidden="true" className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="flex items-start gap-4 border-b border-border pb-5">
          <div className="h-20 w-14 shrink-0 animate-pulse rounded-lg bg-muted" />
          <div className="w-full space-y-2">
            <div className="h-5 w-48 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-36 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-44 animate-pulse rounded bg-muted" />
          </div>
        </div>

        <div className="space-y-3">
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-6 w-full animate-pulse rounded bg-muted" />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <div className="h-10 w-28 animate-pulse rounded-full bg-muted" />
          <div className="h-10 w-40 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}
