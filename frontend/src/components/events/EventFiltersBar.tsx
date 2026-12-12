import { format } from 'date-fns';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '../ui/button';
import { Calendar } from '../ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

interface EventFiltersBarProps {
  categories: string[];
  selectedCategory: string;
  selectedDate: Date | undefined;
  underFifty: boolean;
  filtersOpen: boolean;
  hasActiveFilters: boolean;
  onFiltersOpenChange: (open: boolean) => void;
  onSelectCategory: (category: string) => void;
  onSelectDate: (date: Date | undefined) => void;
  onToggleUnderFifty: () => void;
  onReset: () => void;
}

export function EventFiltersBar({
  categories,
  selectedCategory,
  selectedDate,
  underFifty,
  filtersOpen,
  hasActiveFilters,
  onFiltersOpenChange,
  onSelectCategory,
  onSelectDate,
  onToggleUnderFifty,
  onReset,
}: EventFiltersBarProps) {
  function pillClass(active: boolean): string {
    if (active) {
      return 'rounded-full border border-foreground bg-foreground px-3.5 py-1.5 text-xs font-medium text-background transition-colors';
    }
    return 'rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted';
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={filtersOpen} onOpenChange={onFiltersOpenChange}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5 rounded-full">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {selectedDate ? format(selectedDate, 'MMM d') : 'Filters'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(d) => {
              onSelectDate(d);
              onFiltersOpenChange(false);
            }}
          />
        </PopoverContent>
      </Popover>

      <button type="button" onClick={() => onSelectCategory('')} className={pillClass(selectedCategory === '')}>
        All
      </button>

      {categories.map((cat) => (
        <button
          key={cat}
          type="button"
          onClick={() => onSelectCategory(selectedCategory === cat ? '' : cat)}
          className={pillClass(selectedCategory === cat)}
        >
          {cat}
        </button>
      ))}

      <button type="button" onClick={onToggleUnderFifty} className={pillClass(underFifty)}>
        Under $50
      </button>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
