import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { AuthProvider } from '../context/AuthContext';
import { LocationProvider } from '../context/LocationContext';
import { ThemeProvider } from '../context/ThemeContext';

export function renderWithProviders(
  ui: ReactNode,
  options: { initialEntries?: string[] } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <LocationProvider>
            <MemoryRouter initialEntries={options.initialEntries ?? ['/']}>
              {ui}
            </MemoryRouter>
          </LocationProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}
