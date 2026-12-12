import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Crown,
  Gem,
  Images,
  Languages,
  MapPin,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchEventById } from '../api/events';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { useAuth } from '../context/AuthContext';
import {
  formatOnwardsPrice,
  formatShortEventDate,
  getCategoryVisual,
  getEventLanguages,
} from '../lib/eventVisuals';

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [languagePromptOpen, setLanguagePromptOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => fetchEventById(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">Event not found or could not be loaded.</p>
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/">Back to events</Link>
        </Button>
      </div>
    );
  }

  const visual = getCategoryVisual(event.category);
  const languages = getEventLanguages(event.category);
  const isPast = new Date(event.dateTime) <= new Date();
  const soldOut = event.seatsAvailable <= 0;
  const unitPrice = Number(event.ticketPrice);

  const faqs = [
    {
      q: `When is ${event.name} taking place?`,
      a: `${event.name} is scheduled for ${formatShortEventDate(event.dateTime)} at ${event.venue}.`,
    },
    {
      q: `What languages is ${event.name} available in?`,
      a: `Available in ${languages.join(', ')}.`,
    },
    {
      q: 'Can I cancel my booking later?',
      a: 'Yes, confirmed bookings can be cancelled any time before the event start time from My Bookings, and seats are restored automatically.',
    },
  ];

  const handleBookClick = (): void => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (languages.length > 1) {
      setLanguagePromptOpen(true);
      return;
    }
    navigate(`/events/${event.id}/book?lang=${encodeURIComponent(languages[0])}`);
  };

  const handleSelectLanguage = (lang: string): void => {
    setLanguagePromptOpen(false);
    navigate(`/events/${event.id}/book?lang=${encodeURIComponent(lang)}`);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Title & Date Header */}
      <div className="space-y-1.5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All events
        </Link>
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {event.name}
        </h1>
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
          {formatShortEventDate(event.dateTime)}
          {languages.length > 1 && (
            <span className="ml-2 text-muted-foreground">
              · {languages[0]} +{languages.length - 1} more
            </span>
          )}
        </p>
      </div>

      {/* Unified Rounded Hero + 2x2 Collage */}
      <div className="grid gap-2 overflow-hidden rounded-2xl md:grid-cols-[1.45fr_1fr]">
        <div
          className={`flex min-h-[260px] flex-col justify-between bg-gradient-to-br ${visual.gradient} p-6 text-white sm:min-h-[340px]`}
        >
          <div className="flex items-center justify-between">
            <Badge className="border-0 bg-black/30 text-xs font-semibold text-white backdrop-blur">
              {event.category}
            </Badge>
            <span className="font-mono text-xs text-white/80">{event.eventCode}</span>
          </div>
          <div className="space-y-2">
            <p className={`text-xs font-semibold tracking-widest uppercase ${visual.accentText}`}>
              {visual.eyebrow}
            </p>
            <h2 className="font-display text-2xl font-bold sm:text-4xl">{event.name}</h2>
            <p className="text-sm text-white/85">{event.venue}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col justify-between bg-gradient-to-br from-slate-800 to-slate-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Venue</span>
            <p className="text-sm font-semibold leading-snug">{event.venue}</p>
          </div>
          <div className="flex flex-col justify-between bg-gradient-to-br from-indigo-900 to-slate-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Seats Left</span>
            <p className="font-display text-2xl font-bold">
              {event.seatsAvailable}
              <span className="ml-1 text-xs font-normal text-white/70">/ {event.totalSeats}</span>
            </p>
          </div>
          <div className="flex flex-col justify-between bg-gradient-to-br from-zinc-800 to-zinc-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Languages</span>
            <p className="text-sm font-semibold">{languages.join(', ')}</p>
          </div>
          <div className="relative flex flex-col justify-between bg-gradient-to-br from-purple-900 to-slate-950 p-4 text-white">
            <span className="text-[11px] font-medium text-white/70 uppercase">Gallery</span>
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 shadow hover:bg-zinc-100"
            >
              <Images className="h-3.5 w-3.5" />
              Show all photos
            </button>
          </div>
        </div>
      </div>

      {/* Two-Column Body + Sticky Booking Sidebar */}
      <div className="grid items-start gap-8 lg:grid-cols-[1.45fr_0.95fr]">
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-display text-xl font-bold text-foreground">About</h2>
            <p className="leading-relaxed text-muted-foreground">
              {event.description ??
                `Experience ${event.name} live at ${event.venue}. Reserve your seats early to lock in current pricing and guarantee entry.`}
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-foreground">Highlights</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Crown className="h-4 w-4 text-amber-500" />
                  Why this event stands out
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {visual.highlights[0]}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Gem className="h-4 w-4 text-indigo-500" />
                  What you&apos;ll experience
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {visual.highlights[1]}
                </p>
              </div>
            </div>
          </section>

          {/* Frequently Asked Questions (Reference Image 3) */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-foreground">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-border rounded-2xl border border-border bg-card">
              {faqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q} className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-foreground"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Booking & Venue Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div>
              <p className="font-display text-xl font-bold text-foreground">
                {formatOnwardsPrice(event.ticketPrice)}
              </p>
              <p className="text-xs text-muted-foreground">
                {isPast
                  ? 'Event has ended'
                  : soldOut
                    ? 'Sold out'
                    : `${event.seatsAvailable} seats available`}
              </p>
            </div>
            <Button
              size="lg"
              disabled={isPast || soldOut}
              onClick={handleBookClick}
              className="rounded-full bg-zinc-900 px-6 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {isPast ? 'Ended' : soldOut ? 'Sold out' : user ? 'Book tickets' : 'Sign in to book'}
            </Button>
          </div>

          <div className="divide-y divide-border rounded-2xl border border-border bg-card shadow-xs">
            <div className="flex items-start gap-3 p-4">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold text-foreground">{event.venue}</p>
                <p className="text-xs text-muted-foreground">Code: {event.eventCode}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-4">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {formatShortEventDate(event.dateTime)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Free cancellation until event start time
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Multi-Language Prompt Dialog (Asked when event supports multiple languages) */}
      <Dialog open={languagePromptOpen} onOpenChange={setLanguagePromptOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Languages className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Select Language
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {event.name} is available in multiple languages. Choose your preferred language to view
            showtimes and book tickets.
          </p>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            {languages.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => handleSelectLanguage(lang)}
                className="rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:border-indigo-500 hover:bg-indigo-500/10"
              >
                {lang}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Photo Gallery Preview Dialog */}
      <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{event.name} — Event Preview</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div
              className={`rounded-xl bg-gradient-to-br ${visual.gradient} p-5 text-white sm:col-span-2`}
            >
              <p className="text-xs uppercase tracking-wider text-white/80">{event.category}</p>
              <p className="mt-1 font-display text-xl font-bold">{event.name}</p>
              <p className="mt-1 text-xs text-white/80">{event.venue}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <p className="text-xs text-muted-foreground">Pass Price</p>
              <p className="mt-1 font-medium">${unitPrice.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <p className="text-xs text-muted-foreground">Capacity</p>
              <p className="mt-1 font-medium">
                {event.seatsAvailable} of {event.totalSeats} seats available
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
