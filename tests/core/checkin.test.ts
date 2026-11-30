import { checkinDue, yesterdayLine } from '@core/checkin.ts';
import { computeHomeState, emptyDay, type HabitSnapshot } from '@core/homeState.ts';

const profile = {
  goal: 'lose' as const,
  sex: 'female' as const,
  birthDate: '1996-06-15',
  heightCm: 165,
  weightKg: 70,
  pregnantOrBreastfeeding: false,
};
// Wednesday 2026-12-02: no recap window. Protein target 112g, floor 1,200.
const TODAY = '2026-12-02';
const YESTERDAY = '2026-12-01';
const at = (hour: number, minute = 0) => ({ date: TODAY, minutes: hour * 60 + minute });
const open = { trigger: 'app_open' as const, alreadyShownThisOpen: false };
const day = (date: string, over: Partial<ReturnType<typeof emptyDay>> = {}) => ({ ...emptyDay(date), ...over });

const snap = (over: Partial<HabitSnapshot> = {}): HabitSnapshot => ({
  profile,
  days: [],
  swapCount: 0,
  milestonesShown: ['first_meal', 'first_protein_hit'],
  proteinWinDays: [],
  recapWeeks: [],
  nudgeDays: [],
  checkinDays: [],
  signupDay: '2026-11-20',
  ...over,
});

describe('when the check-in comes', () => {
  const due = (now: { date: string; minutes: number }, over: { signupDay?: string | null; usedDays?: string[] } = {}) =>
    checkinDue({ now, signupDay: over.signupDay === undefined ? '2026-11-20' : over.signupDay, usedDays: over.usedDays ?? [] });

  it('is due from 4am until 11am', () => {
    expect(due(at(3, 59))).toBe(false);
    expect(due(at(4))).toBe(true);
    expect(due(at(10, 59))).toBe(true);
    expect(due(at(11))).toBe(false);
  });

  it('comes once per app day, and never on the day Setup finished', () => {
    expect(due(at(8), { usedDays: [TODAY] })).toBe(false);
    expect(due(at(8), { usedDays: [YESTERDAY] })).toBe(true);
    expect(due(at(8), { signupDay: TODAY })).toBe(false);
    expect(due(at(8), { signupDay: null })).toBe(false);
  });

  it('never replays a morning after flying west', () => {
    // Used on Dec 2 in Tokyo, then the phone lands where it is still Dec 1, 8am.
    expect(checkinDue({ now: { date: YESTERDAY, minutes: 8 * 60 }, signupDay: '2026-11-20', usedDays: [TODAY] })).toBe(false);
  });
});

describe('the yesterday line', () => {
  const line = (yesterday: ReturnType<typeof day> | undefined, lightAlreadySaid = false) =>
    yesterdayLine({ yesterday, proteinTargetG: 112, floorKcal: 1200, lightAlreadySaid, currentStreak: 12 });

  it('picks the first rule that applies', () => {
    const light = day(YESTERDAY, { mealCount: 2, calories: 900, proteinG: 120, rewardProteinG: 120 });
    expect(line(light)).toEqual({ kind: 'light' });
    expect(line(day(YESTERDAY, { mealCount: 3, calories: 1500, proteinG: 142.4, rewardProteinG: 142.4 }))).toEqual({ kind: 'protein', grams: 142 });
    expect(line(day(YESTERDAY, { mealCount: 3, calories: 1500, proteinG: 80, rewardProteinG: 80 }))).toEqual({ kind: 'meals', meals: 3, streak: 12 });
    expect(line(undefined)).toEqual({ kind: 'fresh' });
  });

  it('never says "ran light" twice for the same day', () => {
    const light = day(YESTERDAY, { mealCount: 2, calories: 900, proteinG: 40, rewardProteinG: 40 });
    expect(line(light, true)).toEqual({ kind: 'meals', meals: 2, streak: 12 });
  });

  it('counts a protein day only with protein that earned it (an edit up does not)', () => {
    expect(line(day(YESTERDAY, { mealCount: 3, calories: 1500, proteinG: 130, rewardProteinG: 100 }))).toMatchObject({ kind: 'meals' });
  });
});

describe('the check-in on Home', () => {
  it('shows on the morning open, and says what yesterday was', () => {
    const s = computeHomeState(snap({ days: [day(YESTERDAY, { mealCount: 3, calories: 1500, proteinG: 142, rewardProteinG: 142 })] }), at(8), open);
    expect(s.moment).toEqual({ type: 'checkin', date: TODAY });
    expect(s.checkinDue).toBe(true);
    expect(s.checkin).toEqual({ date: TODAY, yesterday: { kind: 'protein', grams: 142 } });
  });

  it('gives way to a milestone or the recap, and is still used up by that open', () => {
    const s = computeHomeState(snap({ milestonesShown: [], days: [day(YESTERDAY, { mealCount: 1, calories: 500, proteinG: 20, rewardProteinG: 20 })] }), at(8), open);
    expect(s.moment).toEqual({ type: 'milestone', key: 'first_meal' });
    expect(s.checkinDue).toBe(true); // Home records it as used, so it never comes back later
    expect(s.checkin).toBeNull();
  });

  it('only comes on an app open, never after a log', () => {
    const s = computeHomeState(snap(), at(8), { trigger: 'meal_logged', alreadyShownThisOpen: false });
    expect(s.moment).toBeNull();
  });

  it('carries the "Yesterday" nudge while it is still to come, so the nudge never shows twice', () => {
    const light = day(YESTERDAY, { mealCount: 2, calories: 900, proteinG: 40, rewardProteinG: 40 });
    const morning = computeHomeState(snap({ days: [light] }), at(8), open);
    expect(morning.nudge).toBeNull();
    expect(morning.checkin?.yesterday).toEqual({ kind: 'light' });
    // Once used, Home's inline nudge only shows if the check-in didn't say it.
    const later = computeHomeState(snap({ days: [light], checkinDays: [TODAY] }), at(12), open);
    expect(later.nudge).toEqual({ day: YESTERDAY, when: 'yesterday' });
    const said = computeHomeState(snap({ days: [light], checkinDays: [TODAY], nudgeDays: [YESTERDAY] }), at(12), open);
    expect(said.nudge).toBeNull();
  });
});
