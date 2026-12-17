import { describe, expect, it } from 'vitest';
import { createEventSchema, updateEventSchema } from '../src/modules/events/events.schema.js';
import {
  isMovieEvent,
  resolveMovieDurationMinutes,
  resolveMovieReleaseDate,
} from '../src/modules/events/events.service.js';

describe('Movie event releaseDate handling', () => {
  it('identifies MOVIE and MOVIES categories case-insensitively', () => {
    expect(isMovieEvent('MOVIE')).toBe(true);
    expect(isMovieEvent(' movies ')).toBe(true);
    expect(isMovieEvent('CONCERT')).toBe(false);
    expect(isMovieEvent('TECH')).toBe(false);
  });

  it('returns releaseDate only for movie events and null otherwise', () => {
    const release = new Date('2014-11-07T00:00:00.000Z');
    expect(resolveMovieReleaseDate('MOVIE', release)).toEqual(release);
    expect(resolveMovieReleaseDate('movies', release)).toEqual(release);
    expect(resolveMovieReleaseDate('MOVIE', null)).toBeNull();
    expect(resolveMovieReleaseDate('CONCERT', release)).toBeNull();
  });

  it('coerces releaseDate in createEventSchema and updateEventSchema', () => {
    const created = createEventSchema.parse({
      name: 'Interstellar IMAX',
      venue: 'IMAX Dome',
      category: 'MOVIE',
      dateTime: '2027-02-20T18:30:00.000Z',
      releaseDate: '2014-11-07',
      ticketPrice: 22,
      totalSeats: 30,
    });
    expect(created.releaseDate).toBeInstanceOf(Date);
    expect(created.releaseDate?.toISOString()).toBe('2014-11-07T00:00:00.000Z');

    const updated = updateEventSchema.parse({
      releaseDate: '2026-12-18T00:00:00.000Z',
    });
    expect(updated.releaseDate).toBeInstanceOf(Date);
    expect(updated.releaseDate?.toISOString()).toBe('2026-12-18T00:00:00.000Z');
  });

  it('resolves and validates durationMinutes only for movie events', () => {
    expect(resolveMovieDurationMinutes('MOVIE', 160)).toBe(160);
    expect(resolveMovieDurationMinutes('movies', 169)).toBe(169);
    expect(resolveMovieDurationMinutes('MOVIE', null)).toBeNull();
    expect(resolveMovieDurationMinutes('CONCERT', 160)).toBeNull();

    const parsed = createEventSchema.parse({
      name: 'Avengers: Doomsday (3D)',
      venue: 'Sapna Sangeeta Lumiere',
      category: 'MOVIE',
      dateTime: '2027-03-05T19:00:00.000Z',
      durationMinutes: '160',
      ticketPrice: 18,
      totalSeats: 30,
    });
    expect(parsed.durationMinutes).toBe(160);

    const updated = updateEventSchema.parse({ durationMinutes: 165 });
    expect(updated.durationMinutes).toBe(165);
  });
});
