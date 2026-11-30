import { emptyDay } from '@core/homeState.ts';
import type { DayTotals } from '@core/types.ts';
import { isUnderfueled, underfueledNudge } from '@core/underfueled.ts';
import { copy } from '@/copy/en-US.ts';

const TODAY = '2026-11-30';
const YESTERDAY = '2026-11-29';
const FEMALE_FLOOR = 1200;

const day = (date: string, mealCount: number, calories: number): DayTotals => ({ ...emptyDay(date), mealCount, calories });
const at = (hour: number, minute = 0) => ({ date: TODAY, minutes: hour * 60 + minute });
const none = new Set<string>();

describe('under-fueled day', () => {
  it('needs at least 2 meals: 0 or 1 meals never count', () => {
    expect(isUnderfueled(undefined, FEMALE_FLOOR)).toBe(false);
    expect(isUnderfueled(day(TODAY, 1, 300), FEMALE_FLOOR)).toBe(false);
    expect(isUnderfueled(day(TODAY, 2, 900), FEMALE_FLOOR)).toBe(true);
  });

  it('is below the safe floor', () => {
    expect(isUnderfueled(day(TODAY, 3, 1199), FEMALE_FLOOR)).toBe(true);
    expect(isUnderfueled(day(TODAY, 3, 1200), FEMALE_FLOOR)).toBe(false);
    expect(isUnderfueled(day(TODAY, 2, 1400), 1500)).toBe(true); // male floor
  });
});

describe('under-fueled nudge', () => {
  it('shows "Today" only from 8pm', () => {
    const today = day(TODAY, 2, 900);
    expect(underfueledNudge({ now: at(19, 59), today, yesterday: undefined, floorKcal: FEMALE_FLOOR, seen: none })).toBeNull();
    expect(underfueledNudge({ now: at(20, 0), today, yesterday: undefined, floorKcal: FEMALE_FLOOR, seen: none })).toEqual({
      day: TODAY,
      when: 'today',
    });
  });

  it('shows "Yesterday" on the next open when the app was not opened after 8pm', () => {
    const yesterday = day(YESTERDAY, 2, 800);
    expect(underfueledNudge({ now: at(8), today: undefined, yesterday, floorKcal: FEMALE_FLOOR, seen: none })).toEqual({
      day: YESTERDAY,
      when: 'yesterday',
    });
  });

  it('shows one nudge per under-fueled day', () => {
    const yesterday = day(YESTERDAY, 2, 800);
    const seen = new Set([YESTERDAY]);
    expect(underfueledNudge({ now: at(8), today: undefined, yesterday, floorKcal: FEMALE_FLOOR, seen })).toBeNull();
    const today = day(TODAY, 2, 800);
    expect(underfueledNudge({ now: at(21), today, yesterday: undefined, floorKcal: FEMALE_FLOOR, seen: new Set([TODAY]) })).toBeNull();
  });

  it('prefers today after 8pm when both days ran light', () => {
    const nudge = underfueledNudge({
      now: at(21),
      today: day(TODAY, 2, 700),
      yesterday: day(YESTERDAY, 2, 700),
      floorKcal: FEMALE_FLOOR,
      seen: none,
    });
    expect(nudge?.when).toBe('today');
  });

  it('ignores one-meal days and days at or above the floor', () => {
    expect(underfueledNudge({ now: at(22), today: day(TODAY, 1, 300), yesterday: day(YESTERDAY, 4, 1600), floorKcal: FEMALE_FLOOR, seen: none })).toBeNull();
  });

  it('uses the exact copy, with no guilt', () => {
    expect(copy.nudge.today).toBe('Today ran light. A protein-rich snack would help you recover.');
    expect(copy.nudge.yesterday).toBe('Yesterday ran light. A protein-rich breakfast would help you recover.');
  });
});
