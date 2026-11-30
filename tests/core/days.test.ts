import {
  addDays,
  daysBetween,
  isoWeekday,
  isValidTimeZone,
  localDateOf,
  localDayRange,
  localTimeToInstant,
  toLocal,
  weekStart,
} from '@core/days.ts';

const HOUR = 3_600_000;

describe('day boundaries across timezones', () => {
  it('buckets one UTC instant into different local days', () => {
    const instant = '2026-11-30T07:30:00Z';
    expect(localDateOf(instant, 'America/Los_Angeles')).toBe('2026-11-29'); // 23:30 the night before
    expect(localDateOf(instant, 'America/New_York')).toBe('2026-11-30'); // 02:30
    expect(localDateOf(instant, 'Asia/Tokyo')).toBe('2026-11-30'); // 16:30
    expect(localDateOf('2026-11-30T23:30:00Z', 'Pacific/Kiritimati')).toBe('2026-12-01'); // UTC+14
  });

  it('keeps a late-night meal on its local day, not the next UTC day', () => {
    // 11:45pm in Chicago is 05:45 UTC the next day.
    expect(toLocal('2026-12-01T05:45:00Z', 'America/Chicago')).toEqual({ date: '2026-11-30', minutes: 23 * 60 + 45 });
  });

  it('starts a day at local midnight', () => {
    const { start, end } = localDayRange('2026-11-30', 'America/Chicago');
    expect(start.toISOString()).toBe('2026-11-30T06:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-01T06:00:00.000Z');
    expect(localDateOf(new Date(start.getTime() - 1), 'America/Chicago')).toBe('2026-11-29');
    expect(localDateOf(start, 'America/Chicago')).toBe('2026-11-30');
  });

  it('handles 23-hour and 25-hour days at daylight saving changes', () => {
    const spring = localDayRange('2026-03-08', 'America/New_York');
    expect(spring.end.getTime() - spring.start.getTime()).toBe(23 * HOUR);
    const fall = localDayRange('2026-11-01', 'America/New_York');
    expect(fall.end.getTime() - fall.start.getTime()).toBe(25 * HOUR);
  });

  it('turns a local wall time into the right instant', () => {
    expect(localTimeToInstant('2026-11-30', 12 * 60 + 30, 'America/Chicago').toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(localTimeToInstant('2026-07-01', 12 * 60 + 30, 'America/Chicago').toISOString()).toBe('2026-07-01T17:30:00.000Z');
    expect(localTimeToInstant('2026-11-30', 12 * 60 + 30, 'Asia/Kolkata').toISOString()).toBe('2026-11-30T07:00:00.000Z');
  });

  it('follows the device when the timezone changes', () => {
    const lunch = '2026-11-30T20:00:00Z';
    expect(localDateOf(lunch, 'America/Los_Angeles')).toBe('2026-11-30');
    expect(localDateOf(lunch, 'Australia/Sydney')).toBe('2026-12-01');
  });

  it('validates timezone names', () => {
    expect(isValidTimeZone('Europe/London')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });
});

describe('calendar math', () => {
  it('uses Monday-to-Sunday weeks', () => {
    expect(isoWeekday('2026-11-30')).toBe(1); // Monday
    expect(isoWeekday('2026-11-29')).toBe(7); // Sunday
    expect(weekStart('2026-11-29')).toBe('2026-11-23');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekStart('2026-12-03')).toBe('2026-11-30');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(daysBetween('2026-11-01', '2026-11-30')).toBe(29);
  });
});
