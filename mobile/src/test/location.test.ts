import { describe, expect, it } from 'vitest';
import { extractCityAndArea, filterEventsByCity, formatLocationLabel } from '../utils/location';

describe('location utils', () => {
  it('extracts city and area from geocode address', () => {
    expect(
      extractCityAndArea({
        city: 'Bengaluru',
        district: 'Indiranagar',
        region: 'Karnataka',
      }),
    ).toEqual({ city: 'Bengaluru', area: 'Indiranagar' });
  });

  it('avoids duplicating area when area equals city', () => {
    expect(
      extractCityAndArea({
        city: 'Mumbai',
        subregion: 'Mumbai',
        street: 'Linking Road',
      }),
    ).toEqual({ city: 'Mumbai', area: 'Linking Road' });

    expect(
      extractCityAndArea({
        city: 'Pune',
        district: 'Pune',
      }),
    ).toEqual({ city: 'Pune', area: null });
  });

  it('formats location label with or without area', () => {
    expect(formatLocationLabel(null)).toBe('Select City & Area');
    expect(formatLocationLabel({ city: 'Delhi', area: 'Hauz Khas' })).toBe('Hauz Khas, Delhi');
    expect(formatLocationLabel({ city: 'Chennai', area: null })).toBe('Chennai');
  });

  it('filters events to only those matching the selected city', () => {
    const sample = [
      { id: '1', venue: 'Sapna Sangeeta Lumiere, Indore' },
      { id: '2', venue: 'PVR IMAX, Mumbai' },
      { id: '3', venue: 'IMAX Dome, Los Angeles' },
    ];
    expect(filterEventsByCity(sample, 'indore').map((e) => e.id)).toEqual(['1']);
    expect(filterEventsByCity(sample, '').map((e) => e.id)).toEqual(['1', '2', '3']);
  });
});
