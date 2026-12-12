import { Plus, Trash2 } from 'lucide-react';
import type { SeatTier } from '../../types/api';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

interface SeatTierBuilderProps {
  tiers: SeatTier[];
  onChange: (tiers: SeatTier[]) => void;
}

export function SeatTierBuilder({ tiers, onChange }: SeatTierBuilderProps) {
  function updateTier(index: number, field: keyof SeatTier, rawValue: string): void {
    const next = tiers.map((tier, idx) => {
      if (idx !== index) return tier;
      if (field === 'name') {
        return { ...tier, name: rawValue };
      }
      const numeric = Number(rawValue);
      return { ...tier, [field]: Number.isFinite(numeric) ? numeric : 0 };
    });
    onChange(next);
  }

  function addTier(): void {
    onChange([...tiers, { name: 'Standard', seats: 20, price: 20 }]);
  }

  function removeTier(index: number): void {
    if (tiers.length <= 1) return;
    onChange(tiers.filter((_, idx) => idx !== index));
  }

  const totalSeats = tiers.reduce((sum, t) => sum + (t.seats > 0 ? t.seats : 0), 0);
  const minPrice =
    tiers.length > 0 ? Math.min(...tiers.map((t) => (t.price >= 0 ? t.price : 0))) : 0;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-foreground uppercase tracking-wider">
            Hall Seating Structure
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            Total Seats: <strong className="text-foreground">{totalSeats}</strong> · Starting Price:{' '}
            <strong className="text-foreground">${minPrice.toFixed(2)}</strong>
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addTier}>
          <Plus className="h-3.5 w-3.5" />
          Add Tier
        </Button>
      </div>

      <div className="space-y-2">
        {tiers.map((tier, index) => (
          <div key={index} className="grid grid-cols-12 items-center gap-2">
            <Input
              type="text"
              placeholder="Tier (e.g. Royal)"
              value={tier.name}
              onChange={(e) => updateTier(index, 'name', e.target.value)}
              className="col-span-5"
            />
            <Input
              type="number"
              min={1}
              placeholder="Seats"
              value={tier.seats || ''}
              onChange={(e) => updateTier(index, 'seats', e.target.value)}
              className="col-span-3"
            />
            <Input
              type="number"
              min={0}
              step="0.01"
              placeholder="Price ($)"
              value={tier.price}
              onChange={(e) => updateTier(index, 'price', e.target.value)}
              className="col-span-3"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={tiers.length <= 1}
              aria-label={`Remove ${tier.name || 'tier'}`}
              onClick={() => removeTier(index)}
              className="col-span-1 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
