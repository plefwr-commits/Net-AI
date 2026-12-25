import { DAY_FLOWERS, flowerOf } from '@core/dayFlower.ts';
import { addDays, isoWeekday } from '@core/days.ts';

describe("the day's flower", () => {
  const days = Array.from({ length: 7 * 60 }, (_, i) => addDays('2026-12-28', i));

  it('is all seven every week, and never the same two days running', () => {
    expect(isoWeekday(days[0])).toBe(1);
    for (let i = 0; i < days.length; i += 7) expect(new Set(days.slice(i, i + 7).map(flowerOf)).size).toBe(DAY_FLOWERS.length);
    expect(days.slice(1).filter((d, i) => flowerOf(d) === flowerOf(days[i]))).toEqual([]);
  });

  it('is the same all day, and does not follow the day of the week', () => {
    expect(flowerOf('2027-01-11')).toBe(flowerOf('2027-01-11'));
    for (let weekday = 0; weekday < 7; weekday++) expect(new Set(days.filter((_, i) => i % 7 === weekday).map(flowerOf)).size).toBe(DAY_FLOWERS.length);
  });
});
