import { useEffect, useState } from 'react';
import { Ticket } from 'lucide-react';

const LOADER_QUOTES = [
  'Dimming the house lights...',
  'The best seats are waiting...',
  'Checking live venue inventory...',
  'Preparing your ticket stub...',
];

interface TicketPageLoaderProps {
  label?: string;
}

/**
 * Full-page / app-level loader styled as a perforated ticket stub with rotating quotes.
 */
export function TicketPageLoader({ label }: TicketPageLoaderProps) {
  const [quoteIndex, setQuoteIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % LOADER_QUOTES.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);

  const quote = label ?? LOADER_QUOTES[quoteIndex];

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] items-center justify-center px-4 py-12"
    >
      <div className="relative w-full max-w-xs overflow-hidden rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <Ticket className="h-6 w-6 animate-pulse" aria-hidden="true" />
        </div>

        <div className="my-4 border-t border-dashed border-border" />

        <p className="text-sm font-medium text-foreground">{quote}</p>
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}

interface TicketIconLoaderProps {
  className?: string;
}

/**
 * Minimal ticket-only loader (no quotes) for images, outlets, and card placeholders.
 */
export function TicketIconLoader({ className = '' }: TicketIconLoaderProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`flex items-center justify-center bg-muted/60 text-muted-foreground ${className}`}
    >
      <Ticket className="h-7 w-7 animate-pulse" aria-hidden="true" />
    </div>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <TicketIconLoader className="aspect-[4/5] w-full" />
      <div className="space-y-2.5 p-4">
        <div className="h-3 w-24 animate-pulse rounded bg-muted" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
