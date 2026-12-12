import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatOnwardsPrice, formatShortEventDate, getCategoryVisual } from '../../lib/eventVisuals';
import type { EventItem } from '../../types/api';
import { ImageWithTicketLoader } from '../ImageWithTicketLoader';
import { Button } from '../ui/button';

interface SpotlightHeroProps {
  events: EventItem[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onBook: (event: EventItem) => void;
}

export function SpotlightHero({
  events,
  activeIndex,
  onSelectIndex,
  onBook,
}: SpotlightHeroProps) {
  if (events.length === 0) {
    return null;
  }

  const normalizedIndex = activeIndex % events.length;
  const activeHero = events[normalizedIndex];
  const heroVisual = getCategoryVisual(activeHero.category);

  return (
    <section className="relative overflow-hidden border-b border-border/60 bg-background">
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${heroVisual.ambient} opacity-80 blur-2xl`}
      />
      <div className="relative mx-auto px-4 py-10 sm:py-14">
        <div className="flex items-center gap-4">
          {events.length > 1 && (
            <button
              type="button"
              aria-label="Previous featured event"
              onClick={() => onSelectIndex((normalizedIndex - 1 + events.length) % events.length)}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground shadow-sm backdrop-blur hover:bg-background md:flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          <div className="grid flex-1 items-center gap-8 px-4 sm:px-8 md:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/75 px-3 py-1 text-xs font-medium text-muted-foreground tabular-nums backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                {formatShortEventDate(activeHero.dateTime)}
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                {activeHero.name}
              </h1>
              <p className="text-sm font-semibold text-foreground/85 sm:text-base">
                {activeHero.category} <span className="mx-1.5 text-muted-foreground">|</span>{' '}
                {activeHero.venue}
              </p>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {activeHero.description ??
                  `Join us at ${activeHero.venue} on ${formatShortEventDate(activeHero.dateTime)}.`}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="lg"
                  onClick={() => onBook(activeHero)}
                  className="rounded-full bg-zinc-900 px-7 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  Book now
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-full px-6">
                  <Link to={`/events/${activeHero.id}`}>View details</Link>
                </Button>
              </div>
            </div>

            <Link to={`/events/${activeHero.id}`} className="group mx-auto block w-56 sm:w-64">
              <div
                className={`relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br ${heroVisual.gradient} p-5 text-white shadow-2xl ring-1 ring-white/15 transition-transform duration-300 group-hover:-translate-y-1`}
              >
                <ImageWithTicketLoader
                  src={activeHero.imageUrl}
                  alt={activeHero.name}
                  loading="eager"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {activeHero.imageUrl && (
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/45" />
                )}

                <div className="relative flex items-center justify-between">
                  <span className="rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase backdrop-blur">
                    {activeHero.category}
                  </span>
                  <span className="font-mono text-[11px] text-white/85">{activeHero.eventCode}</span>
                </div>

                <div className="relative space-y-2">
                  <p className={`text-[11px] font-semibold tracking-widest uppercase ${heroVisual.accentText}`}>
                    {heroVisual.eyebrow}
                  </p>
                  <h2 className="font-display text-2xl leading-tight font-bold">
                    {activeHero.name}
                  </h2>
                  <p className="text-xs text-white/85">
                    {formatShortEventDate(activeHero.dateTime)}
                  </p>
                </div>

                <div className="relative flex items-center justify-between border-t border-white/15 pt-3 text-xs">
                  <span className="font-semibold">{formatOnwardsPrice(activeHero.ticketPrice)}</span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px]">
                    {activeHero.seatsAvailable} left
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {events.length > 1 && (
            <button
              type="button"
              aria-label="Next featured event"
              onClick={() => onSelectIndex((normalizedIndex + 1) % events.length)}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/80 text-foreground shadow-sm backdrop-blur hover:bg-background md:flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {events.length > 1 && (
          <div className="mt-8 flex items-center justify-center gap-1.5">
            {events.map((ev, idx) => (
              <button
                key={ev.id}
                type="button"
                aria-label={`Show spotlight ${idx + 1}`}
                onClick={() => onSelectIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === normalizedIndex
                    ? 'w-6 bg-foreground'
                    : 'w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/60'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
