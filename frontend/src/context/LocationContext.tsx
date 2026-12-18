import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import {
  extractCityAndArea,
  type GeocodeAddressLike,
  type UserLocation,
} from '../lib/location';

const LOCATION_KEY = 'tada_user_location';

export interface DetectResult {
  ok: boolean;
  error?: string;
}

interface LocationContextValue {
  location: UserLocation | null;
  isDetecting: boolean;
  detectCurrentLocation: () => Promise<DetectResult>;
  setManualLocation: (city: string, area: string | null, filterByCity?: boolean) => void;
  setFilterByCity: (enabled: boolean) => void;
  clearLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

function loadStoredLocation(): UserLocation | null {
  try {
    const raw = localStorage.getItem(LOCATION_KEY);
    return raw ? (JSON.parse(raw) as UserLocation) : null;
  } catch {
    return null;
  }
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<UserLocation | null>(() => loadStoredLocation());
  const [isDetecting, setIsDetecting] = useState(false);

  const persistLocation = useCallback((next: UserLocation | null) => {
    setLocation(next);
    try {
      if (next) {
        localStorage.setItem(LOCATION_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(LOCATION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const detectCurrentLocation = useCallback(async (): Promise<DetectResult> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return {
        ok: false,
        error: 'Geolocation is not supported in this browser. Please enter your city manually.',
      };
    }

    setIsDetecting(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000,
        });
      });

      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
          position.coords.latitude,
        )}&lon=${encodeURIComponent(position.coords.longitude)}`,
        {
          headers: {
            Accept: 'application/json',
          },
        },
      );

      if (!response.ok) {
        return {
          ok: false,
          error: 'Could not look up your city and area. Please enter your city manually.',
        };
      }

      const payload = (await response.json()) as { address?: GeocodeAddressLike };
      if (!payload.address) {
        return {
          ok: false,
          error: 'Could not determine city and area for your coordinates.',
        };
      }

      const { city, area } = extractCityAndArea(payload.address);
      persistLocation({
        city,
        area,
        filterByCity: location?.filterByCity ?? true,
      });
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED
          ? 'Location permission denied. You can still enter your city manually.'
          : err instanceof Error
            ? err.message
            : 'Failed to detect location.';
      return { ok: false, error: message };
    } finally {
      setIsDetecting(false);
    }
  }, [location?.filterByCity, persistLocation]);

  const setManualLocation = useCallback(
    (city: string, area: string | null, filterByCity = true) => {
      const trimmedCity = city.trim();
      if (!trimmedCity) return;
      const trimmedArea = area?.trim() || null;
      persistLocation({
        city: trimmedCity,
        area: trimmedArea,
        filterByCity,
      });
    },
    [persistLocation],
  );

  const setFilterByCity = useCallback(
    (enabled: boolean) => {
      if (!location) return;
      persistLocation({ ...location, filterByCity: enabled });
    },
    [location, persistLocation],
  );

  const clearLocation = useCallback(() => {
    persistLocation(null);
  }, [persistLocation]);

  return (
    <LocationContext.Provider
      value={{
        location,
        isDetecting,
        detectCurrentLocation,
        setManualLocation,
        setFilterByCity,
        clearLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useUserLocation(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useUserLocation must be used inside LocationProvider');
  }
  return ctx;
}
