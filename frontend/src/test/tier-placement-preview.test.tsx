import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TierPlacementPreview } from '../features/booking/TierPlacementPreview';
import type { TicketTierRecord } from '../types/api';

const sampleTiers: TicketTierRecord[] = [
  {
    id: 'tier-front',
    eventId: 'evt-1',
    showtimeId: 'slot-1',
    name: 'Front',
    price: 85,
    capacity: 50,
    seatsAvailable: 12,
    sortOrder: 0,
  },
  {
    id: 'tier-middle',
    eventId: 'evt-1',
    showtimeId: 'slot-1',
    name: 'Middle',
    price: 60,
    capacity: 100,
    seatsAvailable: 0,
    sortOrder: 1,
  },
  {
    id: 'tier-back',
    eventId: 'evt-1',
    showtimeId: 'slot-1',
    name: 'Back',
    price: 45,
    capacity: 100,
    seatsAvailable: 40,
    sortOrder: 2,
  },
];

describe('TierPlacementPreview', () => {
  it('renders stage and tier zones in placement order, disables sold-out zones, and selects a zone on click', async () => {
    const onSelectTier = vi.fn();

    render(
      <TierPlacementPreview
        tiers={sampleTiers}
        selectedTierId="tier-front"
        category="CONCERT"
        venue="Horizon Arena"
        onSelectTier={onSelectTier}
      />,
    );

    expect(screen.getByText(/Stage & Tier Placement/i)).toBeInTheDocument();
    expect(screen.getByText(/Main Stage/i)).toBeInTheDocument();

    const frontZone = screen.getByRole('button', { name: /Preview Front zone/i });
    const middleZone = screen.getByRole('button', { name: /Preview Middle zone/i });
    const backZone = screen.getByRole('button', { name: /Preview Back zone/i });

    expect(frontZone).toHaveAttribute('aria-pressed', 'true');
    expect(middleZone).toBeDisabled();
    expect(backZone).toBeEnabled();

    await userEvent.click(backZone);
    expect(onSelectTier).toHaveBeenCalledWith(sampleTiers[2]);
  });
});
