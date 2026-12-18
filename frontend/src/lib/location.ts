export interface UserLocation {
  city: string;
  area: string | null;
  filterByCity: boolean;
}

export interface GeocodeAddressLike {
  city?: string | null;
  town?: string | null;
  village?: string | null;
  subregion?: string | null;
  county?: string | null;
  district?: string | null;
  suburb?: string | null;
  neighbourhood?: string | null;
  region?: string | null;
  state?: string | null;
  street?: string | null;
  road?: string | null;
  name?: string | null;
}

export function extractCityAndArea(address: GeocodeAddressLike): {
  city: string;
  area: string | null;
} {
  const city =
    address.city?.trim() ||
    address.town?.trim() ||
    address.village?.trim() ||
    address.subregion?.trim() ||
    address.county?.trim() ||
    address.region?.trim() ||
    address.state?.trim() ||
    'Unknown City';

  const rawArea =
    address.district?.trim() ||
    address.suburb?.trim() ||
    address.neighbourhood?.trim() ||
    (address.subregion?.trim() && address.subregion.trim() !== city
      ? address.subregion.trim()
      : null) ||
    address.street?.trim() ||
    address.road?.trim() ||
    address.name?.trim() ||
    null;

  const area = rawArea && rawArea.toLowerCase() !== city.toLowerCase() ? rawArea : null;
  return { city, area };
}

export function formatLocationLabel(
  location: Pick<UserLocation, 'city' | 'area'> | null,
): string {
  if (!location || !location.city.trim()) {
    return 'Select City & Area';
  }
  return location.area ? `${location.area}, ${location.city}` : location.city;
}

export function filterEventsByCity<T extends { venue: string }>(
  events: T[],
  city?: string | null,
): T[] {
  const normalized = city?.trim().toLowerCase();
  if (!normalized) {
    return events;
  }
  return events.filter((event) => event.venue.toLowerCase().includes(normalized));
}
