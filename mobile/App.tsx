import React, { useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandSplash } from './src/components/BrandSplash';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { LocationProvider } from './src/context/LocationContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { RootNavigator } from './src/navigation/RootNavigator';

// Keep native dark splash screen visible while local session/theme state hydrates.
void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if already prevented (e.g. fast refresh)
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      gcTime: 300_000,
    },
  },
});

function ThemedApp() {
  const { isDark, isReady: isThemeReady, colors } = useTheme();
  const { isLoading: isAuthLoading } = useAuth();
  const splashHiddenRef = useRef(false);

  const isAppReady = isThemeReady && !isAuthLoading;

  useEffect(() => {
    if (isAppReady && !splashHiddenRef.current) {
      splashHiddenRef.current = true;
      void SplashScreen.hideAsync().catch(() => {
        // Ignore if splash screen was already hidden
      });
    }
  }, [isAppReady]);

  return (
    <SafeAreaProvider
      style={{ flex: 1, backgroundColor: isAppReady ? colors.background : '#09090b' }}
    >
      <StatusBar style={!isAppReady || isDark ? 'light' : 'dark'} />
      {isAppReady ? <RootNavigator /> : <BrandSplash />}
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <LocationProvider>
            <ThemedApp />
          </LocationProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
