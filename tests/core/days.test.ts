import {
  addDays,
  APP_DAY_START_MINUTES,
  appDayOf,
  appDayRange,
  daysBetween,
  isoWeekday,
  isValidTimeZone,
  localDateOf,
  localDayRange,
  localTimeToInstant,
  toAppDay,
  toLocal,
  wallClockMinutes,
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

describe('the app day starts at 2am', () => {
  it('counts a 1:30am meal toward the previous day', () => {
    // 1:30am CST on Tue 2026-12-01 is 07:30 UTC.
    expect(APP_DAY_START_MINUTES).toBe(120);
    expect(toAppDay('2026-12-01T07:30:00Z', 'America/Chicago')).toEqual({ date: '2026-11-30', minutes: 24 * 60 + 90 });
    expect(appDayOf('2026-12-01T07:59:59Z', 'America/Chicago')).toBe('2026-11-30');
    expect(toAppDay('2026-12-01T08:00:00Z', 'America/Chicago')).toEqual({ date: '2026-12-01', minutes: 120 });
    expect(wallClockMinutes(24 * 60 + 90)).toBe(90);
  });

  it('runs from 2am to 2am', () => {
    const { start, end } = appDayRange('2026-11-30', 'America/Chicago');
    expect(start.toISOString()).toBe('2026-11-30T08:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-01T08:00:00.000Z');
  });

  it('handles the 2am daylight saving jump, which skips the boundary itself', () => {
    // 2026-03-08, New York: 1:59am EST is followed by 3:00am EDT.
    expect(appDayOf('2026-03-08T06:59:00Z', 'America/New_York')).toBe('2026-03-07'); // 1:59am EST
    expect(appDayOf('2026-03-08T07:00:00Z', 'America/New_York')).toBe('2026-03-08'); // 3:00am EDT
    // 2:30am never happens that night: it moves forward by the skipped hour, to 3:30am EDT.
    expect(localTimeToInstant('2026-03-08', 150, 'America/New_York').toISOString()).toBe('2026-03-08T07:30:00.000Z');
    expect(appDayRange('2026-03-08', 'America/New_York').start.toISOString()).toBe('2026-03-08T07:00:00.000Z');
  });

  it('counts the repeated 1am hour on the fall-back night once, toward the previous day', () => {
    // 2026-11-01, New York: 1:30am happens at 05:30Z (EDT) and again at 06:30Z (EST).
    expect(appDayOf('2026-11-01T05:30:00Z', 'America/New_York')).toBe('2026-10-31');
    expect(appDayOf('2026-11-01T06:30:00Z', 'America/New_York')).toBe('2026-10-31');
    expect(appDayOf('2026-11-01T07:00:00Z', 'America/New_York')).toBe('2026-11-01'); // 2:00am EST
  });

  it('follows the device timezone', () => {
    const instant = '2026-11-30T09:00:00Z';
    expect(appDayOf(instant, 'America/Los_Angeles')).toBe('2026-11-29'); // 1:00am PST: still the 29th's app day
    expect(appDayOf(instant, 'Asia/Tokyo')).toBe('2026-11-30'); // 6:00pm JST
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
