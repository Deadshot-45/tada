import { describe, expect, it } from 'vitest';
import { resolveShowtimeInputs } from '../src/modules/events/events.service.js';

describe('Showtime label formatting', () => {
  it('stores only format labels like 2D, 3D, 3D IMAX on generated showtimes', () => {
    const slots = resolveShowtimeInputs({
      name: 'Sample Movie',
      venue: 'IMAX Dome',
      category: 'MOVIE',
      dateTime: new Date('2027-02-20T18:30:00.000Z'),
      ticketPrice: 22,
      totalSeats: 30,
      showtimes: [
        { id: '10am', time: '10:00 AM', format: '2D' },
        { id: '2pm', time: '02:00 PM', format: '3D' },
        { id: '6pm', time: '06:30 PM', format: '3D IMAX' },
      ],
    });

    expect(slots.map((s) => s.label)).toEqual(['2D', '3D', '3D IMAX']);
  });
});
