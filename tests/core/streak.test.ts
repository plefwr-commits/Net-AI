import { addDays } from '@core/days.ts';
import { computeStreak } from '@core/streak.ts';

// Week 1: Mon 2026-11-02 .. Sun 2026-11-08. Week 2: Mon 2026-11-09 .. Sun 2026-11-15.
const d = (day: number) => `2026-11-${String(day).padStart(2, '0')}`;
const days = (...nums: number[]) => nums.map(d);

describe('streak', () => {
  it('counts consecutive days with at least one meal', () => {
    expect(computeStreak(days(2, 3, 4), d(4))).toMatchObject({ current: 3, loggedToday: true, status: 'active' });
  });

  it('does not break before today is over', () => {
    expect(computeStreak(days(2, 3, 4), d(5))).toMatchObject({ current: 3, loggedToday: false, status: 'active' });
  });

  it('is none before the first meal ever', () => {
    expect(computeStreak([], d(5))).toMatchObject({ current: 0, status: 'none' });
  });
});

describe('streak freeze', () => {
  it('1 miss in a week survives, and the frozen day adds nothing', () => {
    const r = computeStreak(days(2, 3, 5, 6), d(6));
    expect(r.current).toBe(4);
    expect(r.freezesUsedOn).toEqual([d(4)]);
  });

  it('shows "Freeze used" the next day only', () => {
    expect(computeStreak(days(2, 3), d(5))).toMatchObject({ current: 2, freezeUsedYesterday: true });
    expect(computeStreak(days(2, 3, 5), d(6))).toMatchObject({ current: 3, freezeUsedYesterday: false });
  });

  it('2 misses in one week end it', () => {
    // Miss Wed 4 (freeze), miss Sat 7 (same week): ended.
    const r = computeStreak(days(2, 3, 5, 6), d(8));
    expect(r).toMatchObject({ current: 0, status: 'ended' });
    expect(computeStreak(days(2, 3, 5, 6, 8), d(8)).current).toBe(1);
  });

  it('2 misses in a row end it, even across a week boundary', () => {
    // Logged Wed-Sat, missed Sun 8 (week 1 freeze) and Mon 9 (week 2 has a freeze, but two in a row).
    const r = computeStreak(days(4, 5, 6, 7), d(10));
    expect(r).toMatchObject({ current: 0, status: 'ended' });
    expect(r.freezesUsedOn).toEqual([d(8)]);
  });

  it('2 misses in a row end it inside one week too', () => {
    expect(computeStreak(days(2, 3), d(6)).current).toBe(0);
  });

  it('the freeze resets on Monday', () => {
    // Week 1 freeze on Wed 4; week 2 freeze on Wed 11.
    const r = computeStreak(days(2, 3, 5, 6, 7, 8, 9, 10, 12), d(12));
    expect(r.current).toBe(9);
    expect(r.freezesUsedOn).toEqual([d(4), d(11)]);
  });

  it('no freeze before a 2-day streak', () => {
    expect(computeStreak(days(2, 4), d(4))).toMatchObject({ current: 1, freezesUsedOn: [] });
    expect(computeStreak(days(2), d(4))).toMatchObject({ current: 0, status: 'ended' });
  });

  it('a freeze spent on a dead streak still counts for that week', () => {
    // Mon-Tue logged, Wed and Thu missed (freeze on Wed, then ended).
    // New streak Fri-Sat, miss Sun: the week's freeze is gone, so it ends.
    expect(computeStreak(days(2, 3, 6, 7), d(9)).current).toBe(0);
  });

  it('remembers the best streak ever for the streak milestones', () => {
    const thirty = Array.from({ length: 30 }, (_, i) => addDays('2026-09-01', i));
    const r = computeStreak(thirty, '2026-11-30');
    expect(r.current).toBe(0);
    expect(r.best).toBe(30);
  });

  it('never depends on how much was eaten (it only takes dates)', () => {
    expect(computeStreak.length).toBe(2);
  });
});
