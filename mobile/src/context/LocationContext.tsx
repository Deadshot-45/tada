import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { extractCityAndArea, type UserLocation } from '../utils/location';

const LOCATION_KEY = 'tada_user_location';

interface DetectResult {
  ok: boolean;
  error?: string;
}

interface LocationContextValue {
  location: UserLocation | null;
  isDetecting: boolean;
  detectCurrentLocation: () => Promise<DetectResult>;
  setManualLocation: (city: string, area: string | null, filterByCity?: boolean) => Promise<void>;
  setFilterByCity: (enabled: boolean) => Promise<void>;
  clearLocation: () => Promise<void>;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadSaved() {
      try {
        const raw = await SecureStore.getItemAsync(LOCATION_KEY);
        if (raw && active) {
          setLocation(JSON.parse(raw) as UserLocation);
        }
      } catch {
        // Ignore malformed saved location
      }
    }
    void loadSaved();
    return () => {
      active = false;
    };
  }, []);

  const persistLocation = useCallback(async (next: UserLocation | null) => {
    setLocation(next);
    if (next) {
      await SecureStore.setItemAsync(LOCATION_KEY, JSON.stringify(next));
    } else {
      await SecureStore.deleteItemAsync(LOCATION_KEY);
    }
  }, []);

  const detectCurrentLocation = useCallback(async (): Promise<DetectResult> => {
    setIsDetecting(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return {
          ok: false,
          error: 'Location permission denied. You can still enter your city manually.',
        };
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const results = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      if (!results || results.length === 0) {
        return { ok: false, error: 'Could not determine city and area for your coordinates.' };
      }

      const { city, area } = extractCityAndArea(results[0]);
      const next: UserLocation = {
        city,
        area,
        filterByCity: location?.filterByCity ?? false,
      };
      await persistLocation(next);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to detect location.',
      };
    } finally {
      setIsDetecting(false);
    }
  }, [location?.filterByCity, persistLocation]);

  const setManualLocation = useCallback(
    async (city: string, area: string | null, filterByCity = false) => {
      const trimmedCity = city.trim();
      if (!trimmedCity) return;
      const trimmedArea = area?.trim() || null;
      await persistLocation({
        city: trimmedCity,
        area: trimmedArea,
        filterByCity,
      });
    },
    [persistLocation],
  );

  const setFilterByCity = useCallback(
    async (enabled: boolean) => {
      if (!location) return;
      await persistLocation({ ...location, filterByCity: enabled });
    },
    [location, persistLocation],
  );

  const clearLocation = useCallback(async () => {
    await persistLocation(null);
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
