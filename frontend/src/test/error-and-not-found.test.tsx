import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { NotFoundPage } from '../pages/NotFoundPage';

function Bomb({ state }: { state: { shouldThrow: boolean } }) {
  if (state.shouldThrow) {
    throw new Error('Unexpected render crash');
  }
  return <div>Recovered view</div>;
}

describe('ErrorBoundary & NotFoundPage', () => {
  it('catches render errors in ErrorBoundary and recovers on retry', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bombState = { shouldThrow: true };

    render(
      <MemoryRouter>
        <ErrorBoundary
          onReset={() => {
            bombState.shouldThrow = false;
          }}
        >
          <Bomb state={bombState} />
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/Unexpected render crash/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Try again/i }));

    expect(screen.getByText('Recovered view')).toBeInTheDocument();
    consoleErrorSpy.mockRestore();
  });

  it('renders NotFoundPage for unknown routes with links back to home and events', () => {
    render(
      <MemoryRouter initialEntries={['/does-not-exist']}>
        <Routes>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText(/404/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Page not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to home/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Browse events/i })).toHaveAttribute('href', '/events');
  });
});
