import { useEffect, useState } from 'react';
import { Loader2, LocateFixed } from 'lucide-react';
import { useUserLocation } from '../context/LocationContext';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';

const POPULAR_CITIES = [
  'Indore',
  'Mumbai',
  'Bengaluru',
  'Delhi',
  'Hyderabad',
  'Pune',
  'Chennai',
] as const;

interface LocationPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function LocationPickerModal({ open, onOpenChange }: LocationPickerModalProps) {
  const {
    location,
    isDetecting,
    detectCurrentLocation,
    setManualLocation,
    clearLocation,
  } = useUserLocation();

  const [cityInput, setCityInput] = useState(location?.city ?? '');
  const [areaInput, setAreaInput] = useState(location?.area ?? '');
  const [filterByCity, setFilterByCity] = useState(location?.filterByCity ?? true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCityInput(location?.city ?? '');
      setAreaInput(location?.area ?? '');
      setFilterByCity(location?.filterByCity ?? true);
      setError(null);
    }
  }, [open, location]);

  async function handleDetect(): Promise<void> {
    setError(null);
    const result = await detectCurrentLocation();
    if (result.ok) {
      onOpenChange(false);
    } else if (result.error) {
      setError(result.error);
    }
  }

  function handleSave(e: React.FormEvent): void {
    e.preventDefault();
    if (!cityInput.trim()) {
      setError('Please enter or select a city.');
      return;
    }
    setManualLocation(cityInput, areaInput, filterByCity);
    onOpenChange(false);
  }

  function handleClear(): void {
    clearLocation();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-border bg-card">
        <DialogHeader>
          <DialogTitle>Choose Location</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="mt-2 space-y-4">
          <Button
            type="button"
            variant="outline"
            disabled={isDetecting}
            onClick={() => void handleDetect()}
            className="w-full justify-center gap-2 border-amber-500/30 bg-amber-500/10 text-amber-600 hover:bg-amber-500/15 dark:text-amber-400"
          >
            {isDetecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LocateFixed className="h-4 w-4" />
            )}
            <span>
              {isDetecting ? 'Detecting City & Area...' : 'Use Current Location (GPS)'}
            </span>
          </Button>

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Popular Cities
            </p>
            <div className="flex flex-wrap gap-2">
              {POPULAR_CITIES.map((city) => {
                const active = cityInput.trim().toLowerCase() === city.toLowerCase();
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => {
                      setCityInput(city);
                      setAreaInput('');
                      setError(null);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                    }`}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="location-city-input" className="text-xs font-medium text-foreground">
              City
            </label>
            <Input
              id="location-city-input"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="e.g. Bengaluru"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="location-area-input" className="text-xs font-medium text-foreground">
              Area / Neighborhood (optional)
            </label>
            <Input
              id="location-area-input"
              value={areaInput}
              onChange={(e) => setAreaInput(e.target.value)}
              placeholder="e.g. Indiranagar"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-background/60 px-3 py-2.5 text-sm">
            <span className="font-medium text-foreground">Filter events by this city</span>
            <input
              type="checkbox"
              checked={filterByCity}
              onChange={(e) => setFilterByCity(e.target.checked)}
              className="h-4 w-4 accent-amber-500"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            {location && (
              <Button type="button" variant="outline" onClick={handleClear}>
                Clear
              </Button>
            )}
            <Button type="submit">Save Location</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
