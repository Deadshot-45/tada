import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { formatOnwardsPrice, formatShortEventDate, getCategoryVisual } from '../../lib/eventVisuals';
import type { EventItem } from '../../types/api';
import { ImageWithTicketLoader } from '../ImageWithTicketLoader';
import { TicketIconLoader } from '../TicketLoader';
import { Button } from '../ui/button';
import { SpotlightTagBadge } from './SpotlightTagBadge';

interface SpotlightHeroProps {
  events: EventItem[];
  activeIndex: number;
  isLoading?: boolean;
  onSelectIndex: (index: number) => void;
  onBook: (event: EventItem) => void;
}

export function SpotlightHero({
  events,
  activeIndex,
  isLoading = false,
  onSelectIndex,
  onBook,
}: SpotlightHeroProps) {
  const shouldReduceMotion = useReducedMotion();

  if (isLoading && events.length === 0) {
    return (
      <section
        aria-label="Loading featured events"
        className="relative overflow-hidden border-b border-border/60 bg-background"
      >
        <div className="relative mx-auto px-4 py-8 sm:py-12 md:py-14">
          <div className="grid items-center gap-6 px-0 sm:px-8 md:grid-cols-[1.2fr_0.8fr] md:gap-8">
            <div className="space-y-3 text-center md:space-y-4 md:text-left">
              <div className="mx-auto h-6 w-36 animate-pulse rounded-full bg-muted md:mx-0" />
              <div className="mx-auto h-9 w-3/4 animate-pulse rounded-xl bg-muted sm:h-12 md:mx-0" />
              <div className="mx-auto h-5 w-1/2 animate-pulse rounded-lg bg-muted md:mx-0" />
              <div className="space-y-2 pt-1">
                <div className="mx-auto h-4 w-full max-w-xl animate-pulse rounded bg-muted md:mx-0" />
                <div className="mx-auto h-4 w-4/5 max-w-lg animate-pulse rounded bg-muted md:mx-0" />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 md:justify-start">
                <div className="h-11 w-32 animate-pulse rounded-full bg-muted" />
                <div className="h-11 w-32 animate-pulse rounded-full bg-muted" />
              </div>
            </div>

            <div className="order-first mx-auto w-full max-w-[260px] sm:w-64 md:order-last">
              <TicketIconLoader className="aspect-[4/3] w-full rounded-2xl border border-border/60 shadow-2xl sm:aspect-[3/4]" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (events.length === 0) {
    return null;
  }

  const normalizedIndex = activeIndex % events.length;
  const activeHero = events[normalizedIndex];
  const heroVisual = getCategoryVisual(activeHero.category);

  return (
    <section className="relative overflow-hidden border-b border-border/60 bg-background">
      {/* Small-screen full-bleed hero background image */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${heroVisual.gradient} md:hidden`}
      >
        {activeHero.imageUrl && (
          <img
            src={activeHero.imageUrl}
            alt=""
            className="h-full w-full object-cover opacity-70"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/25" />
      </div>

      <div
        className={`pointer-events-none absolute inset-0 hidden bg-gradient-to-b ${heroVisual.ambient} opacity-80 blur-2xl md:block`}
      />
      <div className="relative mx-auto flex min-h-[500px] flex-col justify-end px-4 py-10 sm:min-h-[540px] sm:py-12 md:block md:min-h-0 md:py-14">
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

          <AnimatePresence mode="wait">
            <motion.div
              key={activeHero.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="grid flex-1 items-center gap-6 px-0 sm:px-8 md:grid-cols-[1.2fr_0.8fr] md:gap-8"
              style={{ perspective: '1000px' }}
            >
            <div className="space-y-3 text-center md:space-y-4 md:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <SpotlightTagBadge
                  tag={activeHero.spotlightTag ?? 'FEATURED'}
                  className="px-3 py-1 text-[11px]"
                />
                <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/40 px-3 py-1 text-xs font-medium text-white/90 tabular-nums backdrop-blur md:border-border/80 md:bg-background/75 md:text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 md:bg-indigo-500" />
                  {formatShortEventDate(activeHero.dateTime)}
                </div>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl md:text-foreground lg:text-5xl">
                {activeHero.name}
              </h1>
              <p className="text-xs font-semibold text-white/90 sm:text-base md:text-foreground/85">
                {activeHero.category}{' '}
                <span className="mx-1.5 text-white/60 md:text-muted-foreground">|</span>{' '}
                {activeHero.venue}
              </p>
              <p className="mx-auto max-w-xl text-sm leading-relaxed text-white/80 sm:text-base md:mx-0 md:text-muted-foreground">
                {activeHero.description ??
                  `Join us at ${activeHero.venue} on ${formatShortEventDate(activeHero.dateTime)}.`}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 md:justify-start">
                <Button
                  size="lg"
                  onClick={() => onBook(activeHero)}
                  className="w-full rounded-full bg-white px-7 text-zinc-900 hover:bg-white/90 sm:w-auto md:bg-zinc-900 md:text-white md:hover:bg-zinc-800 md:dark:bg-zinc-100 md:dark:text-zinc-900 md:dark:hover:bg-zinc-200"
                >
                  Book now
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full rounded-full border-white/35 bg-black/30 px-6 text-white hover:bg-black/50 sm:w-auto md:border-border md:bg-transparent md:text-foreground md:hover:bg-muted"
                >
                  <Link to={`/events/${activeHero.id}`}>View details</Link>
                </Button>
              </div>
            </div>

            <Link
              to={`/events/${activeHero.id}`}
              className="group hidden mx-auto w-full max-w-[260px] sm:w-64 md:block"
            >
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94, rotateY: 6 }}
                animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                whileHover={shouldReduceMotion ? undefined : { y: -8, rotateY: -4, scale: 1.02 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                className={`relative flex aspect-[4/3] w-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br sm:aspect-[3/4] ${heroVisual.gradient} p-4 text-white shadow-2xl ring-1 ring-white/15 sm:p-5`}
              >
                <ImageWithTicketLoader
                  key={activeHero.imageUrl ?? activeHero.id}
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

                <div className="relative space-y-1.5 sm:space-y-2">
                  <p className={`text-[11px] font-semibold tracking-widest uppercase ${heroVisual.accentText}`}>
                    {heroVisual.eyebrow}
                  </p>
                  <h2 className="font-display text-xl leading-tight font-bold sm:text-2xl">
                    {activeHero.name}
                  </h2>
                  <p className="text-xs text-white/85">
                    {formatShortEventDate(activeHero.dateTime)}
                  </p>
                </div>

                <div className="relative flex items-center justify-between border-t border-white/15 pt-2.5 text-xs sm:pt-3">
                  <span className="font-semibold">{formatOnwardsPrice(activeHero.ticketPrice)}</span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px]">
                    {activeHero.seatsAvailable} left
                  </span>
                </div>
              </motion.div>
            </Link>
            </motion.div>
          </AnimatePresence>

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
          <div className="mt-6 flex items-center justify-center gap-3 sm:mt-8">
            <button
              type="button"
              aria-label="Previous featured event"
              onClick={() => onSelectIndex((normalizedIndex - 1 + events.length) % events.length)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/40 text-white shadow-sm backdrop-blur hover:bg-black/60 md:hidden"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5">
              {events.map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  aria-label={`Show spotlight ${idx + 1}`}
                  onClick={() => onSelectIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === normalizedIndex
                      ? 'w-6 bg-white md:bg-foreground'
                      : 'w-1.5 bg-white/45 hover:bg-white/75 md:bg-muted-foreground/35 md:hover:bg-muted-foreground/60'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Next featured event"
              onClick={() => onSelectIndex((normalizedIndex + 1) % events.length)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-black/40 text-white shadow-sm backdrop-blur hover:bg-black/60 md:hidden"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
