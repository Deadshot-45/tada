export interface CategoryVisual {
  gradient: string;
  ambient: string;
  accentText: string;
  eyebrow: string;
  highlights: [string, string];
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  MOVIE: {
    gradient: 'from-rose-600 via-fuchsia-800 to-slate-950',
    ambient: 'from-rose-500/25 via-fuchsia-500/15 to-transparent',
    accentText: 'text-rose-200',
    eyebrow: 'NOW SHOWING IN CINEMAS',
    highlights: [
      'Available in multiple languages and 2D / 3D screen formats.',
      'Choose your preferred showtime, language, and seat count.',
    ],
  },
  CONCERT: {
    gradient: 'from-fuchsia-600 via-purple-700 to-slate-900',
    ambient: 'from-fuchsia-500/25 via-purple-500/15 to-transparent',
    accentText: 'text-fuchsia-200',
    eyebrow: 'LIVE MUSIC & STAGE',
    highlights: [
      'Full-spectrum concert acoustics with curated headliner sets.',
      'Instant digital ticket confirmation with guaranteed seat allocation.',
    ],
  },
  TECH: {
    gradient: 'from-cyan-600 via-blue-700 to-slate-950',
    ambient: 'from-cyan-500/25 via-blue-500/15 to-transparent',
    accentText: 'text-cyan-200',
    eyebrow: 'ENGINEERING & SYSTEMS',
    highlights: [
      'Deep-dive technical sessions led by practicing systems engineers.',
      'Networking lounges, Q&A panels, and hands-on architecture tracks.',
    ],
  },
  SPORTS: {
    gradient: 'from-emerald-600 via-teal-700 to-slate-950',
    ambient: 'from-emerald-500/25 via-teal-500/15 to-transparent',
    accentText: 'text-emerald-200',
    eyebrow: 'STADIUM MATCHDAY',
    highlights: [
      'High-energy stadium atmosphere with unobstructed sightlines.',
      'Mobile-ready entry and reserved seating blocks.',
    ],
  },
  THEATRE: {
    gradient: 'from-amber-600 via-rose-700 to-slate-950',
    ambient: 'from-amber-500/25 via-rose-500/15 to-transparent',
    accentText: 'text-amber-200',
    eyebrow: 'STAGE & PERFORMANCE',
    highlights: [
      'Intimate auditorium staging with live acoustic accompaniment.',
      'Curated evening performance in a landmark playhouse.',
    ],
  },
  CONFERENCE: {
    gradient: 'from-indigo-600 via-violet-700 to-slate-950',
    ambient: 'from-indigo-500/25 via-violet-500/15 to-transparent',
    accentText: 'text-indigo-200',
    eyebrow: 'SUMMIT & DESIGN',
    highlights: [
      'Single-track keynotes focused on craft, product, and execution.',
      'Interactive workshops and speaker meet-and-greet sessions.',
    ],
  },
};

const DEFAULT_VISUAL: CategoryVisual = {
  gradient: 'from-slate-700 via-zinc-800 to-slate-950',
  ambient: 'from-indigo-500/20 via-slate-500/10 to-transparent',
  accentText: 'text-slate-200',
  eyebrow: 'FEATURED EVENT',
  highlights: [
    'Curated live experience with real-time seat availability.',
    'Instant booking confirmation and flexible pre-event cancellation.',
  ],
};

export function getCategoryVisual(category: string): CategoryVisual {
  return CATEGORY_VISUALS[category.toUpperCase()] ?? DEFAULT_VISUAL;
}

const CATEGORY_IMAGES: Record<string, string> = {
  MOVIE:
    'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=900&q=80',
  CONCERT:
    'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=900&q=80',
  TECH:
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=900&q=80',
  SPORTS:
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=900&q=80',
  THEATRE:
    'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=900&q=80',
  CONFERENCE:
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=900&q=80',
};

const DEFAULT_EVENT_IMAGE =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=80';

export function getEventImageUrl(category: string): string {
  return CATEGORY_IMAGES[category.trim().toUpperCase()] ?? DEFAULT_EVENT_IMAGE;
}

export function formatShortEventDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatOnwardsPrice(price: string | number): string {
  const num = Number(price);
  if (Number.isNaN(num)) return '$0 onwards';
  return Number.isInteger(num) ? `$${num} onwards` : `$${num.toFixed(2)} onwards`;
}

const CATEGORY_LANGUAGES: Record<string, string[]> = {
  MOVIE: ['English', 'Hindi', 'Tamil', 'Telugu'],
  THEATRE: ['English', 'Hindi'],
  CONCERT: ['English', 'Hindi'],
  CONFERENCE: ['English'],
  TECH: ['English'],
  SPORTS: ['English'],
};

export function isMovieEvent(category: string): boolean {
  const normalized = category.trim().toUpperCase();
  return normalized === 'MOVIE' || normalized === 'THEATRE' || normalized === 'THEATER';
}

export function getEventLanguages(category: string): string[] {
  return CATEGORY_LANGUAGES[category.toUpperCase()] ?? ['English'];
}

export interface ShowtimeSlot {
  id: string;
  time: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  format: '2D' | '3D' | 'Standard';
}

export function getEventShowtimes(category: string): ShowtimeSlot[] {
  const isScreen = ['MOVIE', 'THEATRE'].includes(category.toUpperCase());
  const fmt = isScreen ? '3D' : 'Standard';
  return [
    { id: '10am', time: '10:00 AM', period: 'Morning', format: isScreen ? '2D' : 'Standard' },
    { id: '1pm', time: '01:00 PM', period: 'Afternoon', format: fmt },
    { id: '4pm', time: '04:00 PM', period: 'Afternoon', format: isScreen ? '2D' : 'Standard' },
    { id: '7pm', time: '07:00 PM', period: 'Evening', format: fmt },
    { id: '10pm', time: '10:00 PM', period: 'Evening', format: fmt },
  ];
}

