import { describe, expect, it } from 'vitest';
import {
  generateScheduleSessions,
  MAX_SCHEDULE_DAYS,
} from '../components/admin/ShowtimesBuilder';

describe('generateScheduleSessions', () => {
  it('generates inclusive multi-day sessions when repeatDaily is enabled', () => {
    const result = generateScheduleSessions({
      startDate: '2027-06-10',
      endDate: '2027-06-12',
      repeatDaily: true,
      slots: [
        { id: '1', startTime: '10:00', endTime: '12:00', label: 'Morning' },
        { id: '2', startTime: '18:00', endTime: '20:30', label: 'Evening' },
      ],
    });

    expect(result.errors).toEqual([]);
    expect(result.sessions).toHaveLength(6);
    expect(result.sessions[0].label).toBe('Morning');
    expect(result.sessions[0].endsAt).toBeDefined();
  });

  it('uses only startDate when repeatDaily is disabled', () => {
    const result = generateScheduleSessions({
      startDate: '2027-06-10',
      endDate: '2027-06-15',
      repeatDaily: false,
      slots: [{ id: '1', startTime: '19:00', endTime: '', label: 'Opening' }],
    });

    expect(result.errors).toEqual([]);
    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0].endsAt).toBeUndefined();
  });

  it('rejects endDate earlier than startDate, invalid endTime, and duplicates', () => {
    const badRange = generateScheduleSessions({
      startDate: '2027-06-12',
      endDate: '2027-06-10',
      repeatDaily: true,
      slots: [{ id: '1', startTime: '10:00', endTime: '', label: '' }],
    });
    expect(badRange.errors.some((e) => e.includes('End date'))).toBe(true);

    const badEndTime = generateScheduleSessions({
      startDate: '2027-06-10',
      endDate: '2027-06-10',
      repeatDaily: false,
      slots: [{ id: '1', startTime: '18:00', endTime: '17:00', label: '' }],
    });
    expect(badEndTime.errors.some((e) => e.includes('end time must be after'))).toBe(true);

    const duplicate = generateScheduleSessions({
      startDate: '2027-06-10',
      endDate: '2027-06-10',
      repeatDaily: false,
      slots: [
        { id: '1', startTime: '18:00', endTime: '', label: 'A' },
        { id: '2', startTime: '18:00', endTime: '', label: 'B' },
      ],
    });
    expect(duplicate.errors.some((e) => e.includes('Duplicate session'))).toBe(true);
  });

  it('enforces maximum schedule day range', () => {
    const tooLong = generateScheduleSessions({
      startDate: '2027-06-01',
      endDate: '2027-07-15',
      repeatDaily: true,
      slots: [{ id: '1', startTime: '10:00', endTime: '', label: '' }],
    });
    expect(tooLong.errors[0]).toContain(String(MAX_SCHEDULE_DAYS));
    expect(tooLong.sessions).toHaveLength(0);
  });
});
