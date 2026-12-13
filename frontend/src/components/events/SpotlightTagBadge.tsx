import { Flame, Sparkles, TrendingUp, Zap } from "lucide-react";
import { cn } from "../../lib/utils";
import type { SpotlightTag } from "../../types/api";

const SPOTLIGHT_META: Record<
  SpotlightTag,
  { label: string; className: string; Icon: typeof Flame }
> = {
  TRENDING: {
    label: "Trending",
    className:
      "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm",
    Icon: Flame,
  },
  SELLING_FAST: {
    label: "Selling Fast",
    className:
      "bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm",
    Icon: Zap,
  },
  POPULAR: {
    label: "Popular",
    className:
      "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm",
    Icon: TrendingUp,
  },
  FEATURED: {
    label: "Featured",
    className:
      "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm",
    Icon: Sparkles,
  },
};

interface SpotlightTagBadgeProps {
  tag?: SpotlightTag | null;
  className?: string;
}

export function SpotlightTagBadge({ tag, className }: SpotlightTagBadgeProps) {
  if (!tag) return null;
  const { label, className: toneClass, Icon } = SPOTLIGHT_META[tag];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase",
        toneClass,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
