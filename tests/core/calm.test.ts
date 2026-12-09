// Stage 45: the gentle safety net (a few light days in a row), hunger and
// fullness ratings, and Coach with numbers off.

import { cleanCoachContext, coachReplySpec } from '@core/coachChat.ts';
import { cleanFullnessEntry, FULLNESS_WINDOW_MINUTES, fullnessDue, fullnessWeek, withFullness } from '@core/fullness.ts';
import { computeHomeState, emptyDay, type HabitSnapshot } from '@core/homeState.ts';
import type { DayTotals } from '@core/types.ts';
import { CARE_MIN_DAYS, CARE_WINDOW_DAYS, careSignal } from '@core/underfueled.ts';

const TODAY = '2026-12-09';
const FLOOR = 1200;

const day = (date: string, mealCount: number, calories: number): DayTotals => ({ ...emptyDay(date), mealCount, calories });
const byDate = (...days: DayTotals[]) => new Map(days.map((d) => [d.date, d]));

describe('the gentle safety net', () => {
  it('looks at the last 4 full days and needs 3 of them light', () => {
    expect(CARE_WINDOW_DAYS).toBe(4);
    expect(CARE_MIN_DAYS).toBe(3);
    const light = byDate(day('2026-12-05', 2, 700), day('2026-12-06', 3, 900), day('2026-12-08', 2, 800));
    expect(careSignal({ today: TODAY, byDate: light, floorKcal: FLOOR })).toEqual({ days: 3, since: '2026-12-05' });
  });

  it('stays quiet with only 2 light days, or when one of them was a normal day', () => {
    const two = byDate(day('2026-12-07', 2, 700), day('2026-12-08', 2, 800));
    expect(careSignal({ today: TODAY, byDate: two, floorKcal: FLOOR })).toBeNull();
    const fed = byDate(day('2026-12-05', 2, 700), day('2026-12-06', 3, 1300), day('2026-12-07', 3, 1500), day('2026-12-08', 2, 800));
    expect(careSignal({ today: TODAY, byDate: fed, floorKcal: FLOOR })).toBeNull();
  });

  it('never counts today (it is not over) or days older than the window', () => {
    const light = byDate(day('2026-12-04', 2, 500), day('2026-12-07', 2, 700), day('2026-12-08', 2, 800), day(TODAY, 2, 300));
    expect(careSignal({ today: TODAY, byDate: light, floorKcal: FLOOR })).toBeNull();
  });

  it('ignores days with one meal or none (that is not enough to know)', () => {
    const sparse = byDate(day('2026-12-05', 1, 300), day('2026-12-06', 1, 200), day('2026-12-07', 1, 400), day('2026-12-08', 1, 300));
    expect(careSignal({ today: TODAY, byDate: sparse, floorKcal: FLOOR })).toBeNull();
  });

  it('uses the floor it is given (a higher floor for men)', () => {
    const days = byDate(day('2026-12-06', 3, 1300), day('2026-12-07', 3, 1350), day('2026-12-08', 3, 1400));
    expect(careSignal({ today: TODAY, byDate: days, floorKcal: 1200 })).toBeNull();
    expect(careSignal({ today: TODAY, byDate: days, floorKcal: 1500 })).toEqual({ days: 3, since: '2026-12-06' });
  });

  it('reaches Home as state.care', () => {
    const snap: HabitSnapshot = {
      profile: { goal: 'lose', sex: 'female', birthDate: '1996-06-15', heightCm: 165, weightKg: 70, pregnantOrBreastfeeding: false },
      days: [day('2026-12-06', 2, 700), day('2026-12-07', 2, 800), day('2026-12-08', 3, 900)],
      swapCount: 0,
      milestonesShown: [],
      proteinWinDays: [],
      recapWeeks: [],
      nudgeDays: [],
    };
    const s = computeHomeState(snap, { date: TODAY, minutes: 12 * 60 }, { trigger: 'app_open', alreadyShownThisOpen: false });
    expect(s.care).toEqual({ days: 3, since: '2026-12-06' });
    expect(computeHomeState({ ...snap, days: [] }, { date: TODAY, minutes: 12 * 60 }, { trigger: 'app_open', alreadyShownThisOpen: false }).care).toBeNull();
  });
});

describe('hunger and fullness', () => {
  it('cleans saved ratings and drops anything off the 1 to 5 scale', () => {
    expect(cleanFullnessEntry({ mealId: 'm1', date: TODAY, before: 2, after: 3 })).toEqual({ mealId: 'm1', date: TODAY, before: 2, after: 3 });
    expect(cleanFullnessEntry({ mealId: 'm1', date: TODAY, before: 9, after: 4 })).toEqual({ mealId: 'm1', date: TODAY, before: null, after: 4 });
    expect(cleanFullnessEntry({ mealId: 'm1', date: TODAY, before: 0, after: 7 })).toBeNull();
    expect(cleanFullnessEntry({ mealId: '', date: TODAY, before: 2 })).toBeNull();
    expect(cleanFullnessEntry({ mealId: 'm1', date: 'Tuesday', before: 2 })).toBeNull();
    expect(cleanFullnessEntry('nope')).toBeNull();
  });

  it('keeps before and after together, newest first, and forgets old ones', () => {
    let list = withFullness([], { mealId: 'm1', date: '2026-12-08', which: 'before', value: 2 }, '2026-10-10');
    list = withFullness(list, { mealId: 'm1', date: '2026-12-08', which: 'after', value: 3 }, '2026-10-10');
    list = withFullness(list, { mealId: 'm2', date: TODAY, which: 'after', value: 5 }, '2026-10-10');
    expect(list).toEqual([
      { mealId: 'm2', date: TODAY, before: null, after: 5 },
      { mealId: 'm1', date: '2026-12-08', before: 2, after: 3 },
    ]);
    expect(withFullness(list, { mealId: 'm3', date: TODAY, which: 'before', value: 1 }, TODAY).map((e) => e.mealId)).toEqual(['m3', 'm2']);
  });

  it('asks about the newest meal today, for 3 hours after it', () => {
    expect(FULLNESS_WINDOW_MINUTES).toBe(180);
    const meals = [
      { id: 'breakfast', date: TODAY, minutes: 8 * 60 },
      { id: 'lunch', date: TODAY, minutes: 12 * 60 },
      { id: 'later', date: TODAY, minutes: 18 * 60 },
    ];
    expect(fullnessDue(meals, TODAY, 13 * 60)?.id).toBe('lunch');
    expect(fullnessDue(meals, TODAY, 15 * 60)?.id).toBe('lunch');
    expect(fullnessDue(meals, TODAY, 15 * 60 + 1)).toBeNull();
    expect(fullnessDue(meals, '2026-12-10', 13 * 60)).toBeNull();
  });

  it('counts a week of meals that ended satisfied or full as comfortable', () => {
    const entries = [
      { mealId: 'a', date: TODAY, before: 2, after: 3 },
      { mealId: 'b', date: TODAY, before: null, after: 4 },
      { mealId: 'c', date: '2026-12-05', before: 1, after: 5 },
      { mealId: 'd', date: '2026-12-04', before: 2, after: 1 },
      { mealId: 'e', date: '2026-12-03', before: 2, after: null },
      { mealId: 'f', date: '2026-11-20', before: 2, after: 3 },
    ];
    expect(fullnessWeek(entries, '2026-12-03', TODAY)).toEqual({ rated: 4, comfy: 2 });
    expect(fullnessWeek([], '2026-12-03', TODAY)).toEqual({ rated: 0, comfy: 0 });
  });
});

describe('Coach with numbers off', () => {
  it('only passes calm along when numbers are off or the app is going easy', () => {
    expect(cleanCoachContext({}, TODAY).calm).toBeNull();
    expect(cleanCoachContext({ calm: { numbersOff: false, care: false } }, TODAY).calm).toBeNull();
    expect(cleanCoachContext({ calm: { numbersOff: true } }, TODAY).calm).toEqual({ numbersOff: true, care: false });
    expect(cleanCoachContext({ calm: { care: true, numbersOff: 'yes' } }, TODAY).calm).toEqual({ numbersOff: false, care: true });
  });

  it('turns away replies with grams or calories when numbers are off', () => {
    const reply = (text: string) => ({ reply: text, actions: [], suggestions: [], dish: [], remember: [] });
    const off = coachReplySpec({ numbersOff: true }).check!;
    expect(off(reply('Add 30g of protein to lunch.'))).toBe('says numbers with numbers off');
    expect(off(reply('That was about 450 calories.'))).toBe('says numbers with numbers off');
    expect(off(reply('Try 2 eggs and a slice of toast. Filling and steady.'))).toBeNull();
    expect(coachReplySpec().check!(reply('Add 30g of protein to lunch.'))).toBeNull();
  });
});
