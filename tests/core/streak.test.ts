import { addDays } from '@core/days.ts';
import { computeStreak, FREEZE_EVERY, FREEZE_MAX, FREEZE_MIN_STREAK, FREEZE_START } from '@core/streak.ts';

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

describe('streak freezes (Stage 56)', () => {
  it('starts with 1, earns 1 every 5 days in a row and holds up to 3', () => {
    expect([FREEZE_START, FREEZE_EVERY, FREEZE_MAX, FREEZE_MIN_STREAK]).toEqual([1, 5, 3, 2]);
    expect(computeStreak([], d(5))).toMatchObject({ freezes: 1, freezesEarnedOn: [], toNextFreeze: 5 });
    const twelve = computeStreak(Array.from({ length: 12 }, (_, i) => d(2 + i)), d(13));
    expect(twelve).toMatchObject({ current: 12, freezes: 3, freezesEarnedOn: [d(6), d(11)], toNextFreeze: null });
    // Full at 3: day 15 earns nothing.
    const fifteen = computeStreak(Array.from({ length: 15 }, (_, i) => d(2 + i)), d(16));
    expect(fifteen).toMatchObject({ current: 15, freezes: 3, freezesEarnedOn: [d(6), d(11)] });
  });

  it('counts the days to the next freeze, today included', () => {
    expect(computeStreak(days(2, 3, 4), d(5)).toNextFreeze).toBe(2); // logging today and tomorrow
    expect(computeStreak(days(2, 3, 4), d(4)).toNextFreeze).toBe(2);
    expect(computeStreak(days(2, 3, 4, 5, 6), d(6))).toMatchObject({ freezes: 2, toNextFreeze: 5 });
  });

  it('a missed day uses one, and the saved day adds nothing', () => {
    const r = computeStreak(days(2, 3, 5, 6), d(6));
    expect(r).toMatchObject({ current: 4, freezes: 0 });
    expect(r.freezesUsedOn).toEqual([d(4)]);
  });

  it('shows "Freeze used" the next day only', () => {
    expect(computeStreak(days(2, 3), d(5))).toMatchObject({ current: 2, freezeUsedYesterday: true, freezes: 0 });
    expect(computeStreak(days(2, 3, 5), d(6))).toMatchObject({ current: 3, freezeUsedYesterday: false });
  });

  it('with no freeze, a missed day ends it', () => {
    // Miss Wed 4 (the starting freeze), miss Sat 7 with none: ended.
    const r = computeStreak(days(2, 3, 5, 6), d(8));
    expect(r).toMatchObject({ current: 0, status: 'ended', freezes: 0 });
    expect(computeStreak(days(2, 3, 5, 6, 8), d(8)).current).toBe(1);
  });

  it('banked freezes cover several single misses, more than one a week', () => {
    // 10 days in a row (2 earned: 3 held), then miss Thu 12, Sat 14 and Mon 16.
    const ten = Array.from({ length: 10 }, (_, i) => d(2 + i));
    const r = computeStreak([...ten, d(13), d(15), d(17)], d(17));
    expect(r).toMatchObject({ current: 13, freezes: 0 });
    expect(r.freezesUsedOn).toEqual([d(12), d(14), d(16)]);
  });

  it('two misses in a row end it, and the freeze is not spent on them', () => {
    const r = computeStreak(days(4, 5, 6, 7), d(10));
    expect(r).toMatchObject({ current: 0, status: 'ended', freezes: 1 });
    expect(r.freezesUsedOn).toEqual([]);
    expect(computeStreak(days(2, 3), d(6))).toMatchObject({ current: 0, freezes: 1 });
  });

  it('uses yesterday\'s freeze while today is open, and gives it back if today goes by too', () => {
    expect(computeStreak(days(2, 3), d(5))).toMatchObject({ current: 2, freezes: 0, freezesUsedOn: [d(4)] });
    expect(computeStreak(days(2, 3), d(6))).toMatchObject({ current: 0, freezes: 1, freezesUsedOn: [] });
  });

  it('keeps freezes across a new streak', () => {
    // Earned on day 5, the streak ends with two misses, a new one starts.
    const r = computeStreak(days(2, 3, 4, 5, 6, 9, 10), d(12));
    expect(r).toMatchObject({ current: 2, freezes: 1, freezesUsedOn: [d(11)] });
  });

  it('never before a 2-day streak', () => {
    expect(computeStreak(days(2, 4), d(4))).toMatchObject({ current: 1, freezesUsedOn: [], freezes: 1 });
    expect(computeStreak(days(2), d(4))).toMatchObject({ current: 0, status: 'ended' });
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
