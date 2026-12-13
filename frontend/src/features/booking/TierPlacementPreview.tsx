import { CheckCircle2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { TicketTierRecord } from '../../types/api';

interface TierPlacementPreviewProps {
  tiers: TicketTierRecord[];
  selectedTierId: string | null;
  category?: string;
  venue: string;
  onSelectTier: (tier: TicketTierRecord) => void;
}

function getStageLabel(category?: string): string {
  const upper = (category ?? '').toUpperCase();
  if (upper.includes('SPORT')) return 'Center Arena';
  if (upper.includes('TECH') || upper.includes('CONF')) return 'Keynote Stage';
  if (upper.includes('MOVIE') || upper.includes('FILM')) return 'Cinema Screen';
  if (upper.includes('THEATRE') || upper.includes('DRAMA')) return 'Theatre Stage';
  return 'Main Stage';
}

const ZONE_ACCENTS = [
  {
    active:
      'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/30 shadow-md shadow-indigo-500/10',
    idle: 'border-indigo-500/25 bg-indigo-500/[0.04] hover:border-indigo-500/55 hover:bg-indigo-500/[0.08]',
    bar: 'bg-indigo-500',
    dot: 'bg-indigo-400/70',
  },
  {
    active:
      'border-emerald-500 bg-emerald-500/12 ring-2 ring-emerald-500/30 shadow-md shadow-emerald-500/10',
    idle: 'border-emerald-500/25 bg-emerald-500/[0.04] hover:border-emerald-500/55 hover:bg-emerald-500/[0.08]',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-400/70',
  },
  {
    active:
      'border-amber-500 bg-amber-500/12 ring-2 ring-amber-500/30 shadow-md shadow-amber-500/10',
    idle: 'border-amber-500/25 bg-amber-500/[0.04] hover:border-amber-500/55 hover:bg-amber-500/[0.08]',
    bar: 'bg-amber-500',
    dot: 'bg-amber-400/70',
  },
];

export function TierPlacementPreview({
  tiers,
  selectedTierId,
  category,
  venue,
  onSelectTier,
}: TierPlacementPreviewProps) {
  const shouldReduceMotion = useReducedMotion();
  const sortedTiers = [...tiers].sort((a, b) => a.sortOrder - b.sortOrder);
  const stageLabel = getStageLabel(category);

  return (
    <div className="rounded-2xl border border-border/80 bg-card/80 p-5 shadow-sm backdrop-blur-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-indigo-600 uppercase dark:text-indigo-400">
           
            Stage &amp; Tier Placement
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{venue}</p>
        </div>
        <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          Closest → Furthest
        </span>
      </div>

      {/* Focal Stage / Arena Arc */}
      <div className="mb-5 flex flex-col items-center">
        <div className="relative flex h-11 w-[78%] items-center justify-center rounded-b-[999px] border-x border-b border-indigo-500/40 bg-gradient-to-b from-indigo-500/15 via-indigo-500/10 to-indigo-500/5 shadow-inner">
          <span className="text-[11px] font-bold tracking-[0.22em] text-indigo-700 uppercase dark:text-indigo-300">
            {stageLabel}
          </span>
        </div>
        <div className="mt-1 h-1 w-[62%] rounded-full bg-gradient-to-r from-transparent via-indigo-500/35 to-transparent" />
      </div>

      {/* Stacked Tier Zones */}
      <div className="flex flex-col items-center gap-3">
        {sortedTiers.map((tier, index) => {
          const isSelected = selectedTierId === tier.id;
          const soldOut = tier.seatsAvailable <= 0;
          const accent = ZONE_ACCENTS[index % ZONE_ACCENTS.length];
          const widthClass =
            index === 0 ? 'w-[86%]' : index === 1 ? 'w-[93%]' : 'w-full';
          const remainingPct =
            tier.capacity > 0
              ? Math.max(0, Math.min(100, Math.round((tier.seatsAvailable / tier.capacity) * 100)))
              : 0;
          const dotCount = Math.min(14, 8 + index * 3);

          return (
            <motion.button
              key={tier.id}
              type="button"
              disabled={soldOut}
              aria-pressed={isSelected}
              aria-label={`Preview ${tier.name} zone`}
              onClick={() => onSelectTier(tier)}
              whileHover={shouldReduceMotion || soldOut ? undefined : { scale: 1.01 }}
              whileTap={shouldReduceMotion || soldOut ? undefined : { scale: 0.99 }}
              className={`${widthClass} rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 ${
                isSelected ? accent.active : accent.idle
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground">
                    {tier.name}
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      <CheckCircle2 className="h-3 w-3" />
                      Selected
                    </span>
                  )}
                  {soldOut && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Sold out
                    </span>
                  )}
                </div>
                <span className="font-display text-sm font-bold tabular-nums text-foreground">
                  ${Number(tier.price).toFixed(2)}
                </span>
              </div>

              {/* Visual row/seat density dots */}
              <div
                aria-hidden="true"
                className="mt-2.5 flex items-center justify-center gap-1.5 py-0.5"
              >
                {Array.from({ length: dotCount }).map((_, dotIdx) => (
                  <span
                    key={dotIdx}
                    className={`h-1.5 w-1.5 rounded-full ${
                      soldOut ? 'bg-muted-foreground/30' : accent.dot
                    }`}
                  />
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all ${accent.bar}`}
                    style={{ width: `${remainingPct}%` }}
                  />
                </div>
                <span className="shrink-0 tabular-nums">
                  {tier.seatsAvailable} / {tier.capacity} left
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
