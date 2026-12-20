import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { darkColors, lightColors, type ThemeColors } from '../theme/colors';

export type ThemeMode = 'light' | 'dark';

const THEME_KEY = 'tada_theme_mode';

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  isReady: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(systemScheme === 'light' ? 'light' : 'dark');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadSavedTheme() {
      try {
        const saved = await SecureStore.getItemAsync(THEME_KEY);
        if ((saved === 'light' || saved === 'dark') && active) {
          setModeState(saved);
        }
      } catch {
        // Ignore storage errors and keep system default
      } finally {
        if (active) {
          setIsReady(true);
        }
      }
    }
    void loadSavedTheme();
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback(async (next: ThemeMode) => {
    setModeState(next);
    try {
      await SecureStore.setItemAsync(THEME_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(async () => {
    await setMode(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setMode]);

  const isDark = mode === 'dark';
  const themeColors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider
      value={{
        mode,
        isDark,
        isReady,
        colors: themeColors,
        setMode,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
