// Stage 48: recovery days and the muscle streak. When a day is a recovery day
// and why, the three-cell recharge, the steady-energy dishes, muscle days, the
// week strip, the streak in locked weeks, what Coach is told, and the check
// that keeps Coach from telling anyone to fight their hunger.

import { cleanCoachContext, coachReplySpec } from '@core/coachChat.ts';
import { addDays } from '@core/days.ts';
import {
  bestMuscleStreak,
  cleanMuscle,
  cleanWeeks,
  isLift,
  lockedWeeksIn,
  muscleDays,
  muscleStreak,
  muscleWeek,
  recentWeeks,
  WEEKS_KEPT,
} from '@core/muscle.ts';
import { recipesFor } from '@core/recipes.ts';
import {
  cleanRecovery,
  HARD_LOAD,
  HUNGER_FIGHT,
  RECHARGE_FIBER_G,
  RECHARGE_PROTEIN_G,
  rechargeFor,
  recoveryDay,
  steadyDishes,
  STEADY_FOODS,
  workoutLoad,
} from '@core/recovery.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { musclePromptLines, recoveryPromptLines } from '../../supabase/functions/_shared/prompts.ts';

// A Wednesday; its week starts Monday 2026-12-07.
const TODAY = '2026-12-09';
const MONDAY = '2026-12-07';
const ADULT = { min: 7, max: 9 };

type W = Pick<WorkoutRecord, 'date' | 'activity' | 'minutes' | 'intensity'>;
const w = (date: string, activity: W['activity'], minutes: number, intensity: W['intensity'] = 'moderate'): W => ({ date, activity, minutes, intensity });

describe('recovery days', () => {
  it('is not one after a good night and an easy day', () => {
    expect(recoveryDay({ today: TODAY, sleep: { hours: 7.5, quality: 4 }, sleepNeed: ADULT, workouts: [w(TODAY, 'walk', 30, 'easy')] })).toBeNull();
    expect(recoveryDay({ today: TODAY, sleep: null, sleepNeed: ADULT, workouts: [] })).toBeNull();
  });

  it('follows a short night (more than an hour under what they need)', () => {
    const day = recoveryDay({ today: TODAY, sleep: { hours: 5.5, quality: 3 }, sleepNeed: ADULT, workouts: [] });
    expect(day).toEqual({ reasons: ['short_night'], sleepHours: 5.5, workout: null });
    // A little under is not short.
    expect(recoveryDay({ today: TODAY, sleep: { hours: 6.5, quality: 3 }, sleepNeed: ADULT, workouts: [] })).toBeNull();
  });

  it('follows a rough night whatever the hours, but only when they said how it felt', () => {
    expect(recoveryDay({ today: TODAY, sleep: { hours: 8, quality: 2 }, sleepNeed: ADULT, workouts: [] })?.reasons).toEqual(['rough_night']);
    expect(recoveryDay({ today: TODAY, sleep: { hours: 8, quality: 1 }, sleepNeed: ADULT, workouts: [] })?.sleepHours).toBe(8);
    expect(recoveryDay({ today: TODAY, sleep: { hours: 8, quality: null }, sleepNeed: ADULT, workouts: [] })).toBeNull();
    // A short night is the reason; it isn't also called rough.
    expect(recoveryDay({ today: TODAY, sleep: { hours: 4, quality: 1 }, sleepNeed: ADULT, workouts: [] })?.reasons).toEqual(['short_night']);
  });

  it('counts how hard a workout was: 30 hard minutes, or an hour at a steady effort', () => {
    expect(workoutLoad({ minutes: 30, intensity: 'hard' })).toBe(HARD_LOAD);
    expect(workoutLoad({ minutes: 60, intensity: 'moderate' })).toBe(HARD_LOAD);
    expect(workoutLoad({ minutes: 90, intensity: 'easy' })).toBeLessThan(HARD_LOAD);
  });

  it('follows a hard workout today, or yesterday, naming the biggest session', () => {
    const today = recoveryDay({ today: TODAY, sleep: null, sleepNeed: ADULT, workouts: [w(TODAY, 'strength', 45, 'hard'), w(TODAY, 'walk', 20, 'easy')] });
    expect(today).toEqual({ reasons: ['hard_workout'], sleepHours: null, workout: { when: 'today', activity: 'strength', minutes: 45, intensity: 'hard' } });
    const yesterday = recoveryDay({ today: TODAY, sleep: null, sleepNeed: ADULT, workouts: [w(addDays(TODAY, -1), 'run', 60)] });
    expect(yesterday?.workout?.when).toBe('yesterday');
    // Two sessions that add up count too.
    expect(recoveryDay({ today: TODAY, sleep: null, sleepNeed: ADULT, workouts: [w(TODAY, 'bike', 30), w(TODAY, 'run', 30)] })?.reasons).toEqual(['hard_workout']);
    // Two days ago is too long ago.
    expect(recoveryDay({ today: TODAY, sleep: null, sleepNeed: ADULT, workouts: [w(addDays(TODAY, -2), 'run', 90, 'hard')] })).toBeNull();
  });

  it('can have both a night and a workout behind it', () => {
    const day = recoveryDay({ today: TODAY, sleep: { hours: 5, quality: 2 }, sleepNeed: ADULT, workouts: [w(TODAY, 'hiit', 40, 'hard')] });
    expect(day?.reasons).toEqual(['short_night', 'hard_workout']);
    expect(day?.sleepHours).toBe(5);
  });
});

describe('the recharge', () => {
  it('fills a cell for a protein-packed meal, fiber with a meal, and half the water', () => {
    expect(rechargeFor({ meals: [], glasses: 0, waterTarget: 8 })).toEqual({ done: [], full: false });
    const some = rechargeFor({ meals: [{ proteinG: RECHARGE_PROTEIN_G, fiberG: 2 }], glasses: 3, waterTarget: 8 });
    expect(some).toEqual({ done: ['protein'], full: false });
    const full = rechargeFor({ meals: [{ proteinG: 10, fiberG: RECHARGE_FIBER_G }, { proteinG: 30, fiberG: 1 }], glasses: 4, waterTarget: 8 });
    expect(full).toEqual({ done: ['protein', 'fiber', 'water'], full: true });
  });

  it('rounds half the water up, and never counts water with no target', () => {
    expect(rechargeFor({ meals: [], glasses: 4, waterTarget: 9 }).done).toEqual([]);
    expect(rechargeFor({ meals: [], glasses: 5, waterTarget: 9 }).done).toEqual(['water']);
    expect(rechargeFor({ meals: [], glasses: 5, waterTarget: 0 }).done).toEqual([]);
  });

  it('never fills a cell for eating less: every part is something added', () => {
    const more = rechargeFor({ meals: [{ proteinG: 40, fiberG: 9 }, { proteinG: 35, fiberG: 8 }], glasses: 10, waterTarget: 8 });
    expect(more.full).toBe(true);
  });
});

describe('steady-energy dishes', () => {
  it('picks dishes with protein, fiber and slow carbs that suit them', () => {
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      const dishes = steadyDishes(meal, undefined);
      expect(dishes).toHaveLength(2);
      for (const d of dishes) {
        const words = `${d.name} ${d.ingredients.join(' ')}`.toLowerCase();
        expect(STEADY_FOODS.some((f) => words.includes(f))).toBe(true);
        expect(d.meal).toBe(meal);
      }
    }
  });

  it('respects how they eat', () => {
    const vegan = steadyDishes('dinner', { diet: 'vegan', avoid: [], focus: null });
    const fits = new Set(recipesFor('dinner', { diet: 'vegan', avoid: [], focus: null }).map((r) => r.key));
    expect(vegan.length).toBeGreaterThan(0);
    for (const d of vegan) expect(fits.has(d.key)).toBe(true);
  });
});

describe('muscle days', () => {
  const workouts = [
    { date: MONDAY, activity: 'strength' as const },
    { date: addDays(MONDAY, 1), activity: 'run' as const },
    { date: TODAY, activity: 'strength' as const },
  ];
  const protein = [
    { date: MONDAY, proteinG: 130 },
    { date: addDays(MONDAY, 1), proteinG: 140 },
    { date: TODAY, proteinG: 90 },
  ];

  it('is a strength workout and the protein target on the same day', () => {
    expect(isLift({ activity: 'strength' })).toBe(true);
    expect(isLift({ activity: 'run' })).toBe(false);
    const days = muscleDays({ workouts, days: protein, proteinTargetG: 120 });
    expect([...days.lifts].sort()).toEqual([MONDAY, TODAY]);
    expect([...days.protein].sort()).toEqual([MONDAY, addDays(MONDAY, 1)]);
    expect([...days.muscle]).toEqual([MONDAY]);
  });

  it('never counts protein with no target', () => {
    expect(muscleDays({ workouts, days: protein, proteinTargetG: 0 }).muscle.size).toBe(0);
  });

  it('lays out the week Monday to Sunday, and locks it at two muscle days', () => {
    const one = muscleWeek(muscleDays({ workouts, days: protein, proteinTargetG: 120 }), TODAY);
    expect(one.start).toBe(MONDAY);
    expect(one.days.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(one.days[0]).toMatchObject({ lift: true, protein: true, muscle: true, today: false, future: false });
    expect(one.days[1]).toMatchObject({ lift: false, protein: true, muscle: false });
    expect(one.days[2]).toMatchObject({ lift: true, protein: false, muscle: false, today: true });
    expect(one.days[3].future).toBe(true);
    expect(one).toMatchObject({ count: 1, locked: false });
    const two = muscleWeek(muscleDays({ workouts, days: [...protein, { date: TODAY, proteinG: 125 }], proteinTargetG: 120 }), TODAY);
    expect(two).toMatchObject({ count: 2, locked: true });
  });
});

describe('the muscle streak', () => {
  const weeksBack = (n: number) => addDays(MONDAY, -7 * n);

  it('keeps the Mondays of weeks with two muscle days or more', () => {
    const muscle = new Set([MONDAY, TODAY, weeksBack(1), addDays(weeksBack(2), 2), addDays(weeksBack(2), 4)]);
    expect(lockedWeeksIn(muscle)).toEqual([MONDAY, weeksBack(2)]);
  });

  it('cleans kept weeks: Mondays only, once each, newest first, about two years', () => {
    expect(cleanWeeks([weeksBack(1), MONDAY, MONDAY, TODAY, 'nope', 7, null])).toEqual([MONDAY, weeksBack(1)]);
    expect(cleanWeeks('x')).toEqual([]);
    const many = Array.from({ length: WEEKS_KEPT + 10 }, (_, i) => weeksBack(i));
    expect(cleanWeeks(many)).toHaveLength(WEEKS_KEPT);
  });

  it('counts locked weeks in a row, and this week only once it is locked', () => {
    expect(muscleStreak([], TODAY)).toBe(0);
    // Last week and the one before are locked; this week isn't yet, so the streak still stands.
    expect(muscleStreak([weeksBack(1), weeksBack(2)], TODAY)).toBe(2);
    // This week locks: three.
    expect(muscleStreak([MONDAY, weeksBack(1), weeksBack(2)], TODAY)).toBe(3);
    // A gap ends it.
    expect(muscleStreak([weeksBack(1), weeksBack(3)], TODAY)).toBe(1);
    expect(muscleStreak([weeksBack(2)], TODAY)).toBe(0);
  });

  it('remembers the best run ever', () => {
    expect(bestMuscleStreak([])).toBe(0);
    expect(bestMuscleStreak([weeksBack(1), weeksBack(5), weeksBack(6), weeksBack(7)])).toBe(3);
  });

  it('shows the last eight weeks, oldest first, this week last', () => {
    const recent = recentWeeks([MONDAY, weeksBack(2)], TODAY);
    expect(recent).toHaveLength(8);
    expect(recent[0].start).toBe(weeksBack(7));
    expect(recent[7]).toEqual({ start: MONDAY, locked: true, current: true });
    expect(recent[5]).toEqual({ start: weeksBack(2), locked: true, current: false });
    expect(recent.filter((r) => r.locked)).toHaveLength(2);
  });
});

describe('what Coach is told', () => {
  it('learns why today is a recovery day, never anything else', () => {
    expect(cleanRecovery({ reasons: ['short_night', 'made_up', 'hard_workout'], hours: 5 })).toEqual({ reasons: ['short_night', 'hard_workout'] });
    expect(cleanRecovery({ reasons: [] })).toBeNull();
    expect(cleanRecovery({ reasons: 'short_night' })).toBeNull();
    expect(cleanRecovery(null)).toBeNull();
  });

  it('learns the streak in counts only, and a muscle day always means they lifted', () => {
    expect(cleanMuscle({ weeks: 3, thisWeek: 1, liftedToday: true, muscleToday: false, dates: [MONDAY] })).toEqual({ weeks: 3, thisWeek: 1, liftedToday: true, muscleToday: false });
    expect(cleanMuscle({ weeks: 0, thisWeek: 2, muscleToday: true })).toEqual({ weeks: 0, thisWeek: 2, liftedToday: true, muscleToday: true });
    expect(cleanMuscle({ weeks: -1, thisWeek: 1 })).toBeNull();
    expect(cleanMuscle({ weeks: 2, thisWeek: 9 })).toBeNull();
    expect(cleanMuscle({ weeks: 1.5, thisWeek: 1 })).toBeNull();
  });

  it('carries both through the coach context', () => {
    const ctx = cleanCoachContext({ recovery: { reasons: ['rough_night'] }, muscle: { weeks: 4, thisWeek: 2, liftedToday: false, muscleToday: false } }, TODAY);
    expect(ctx.recovery).toEqual({ reasons: ['rough_night'] });
    expect(ctx.muscle).toEqual({ weeks: 4, thisWeek: 2, liftedToday: false, muscleToday: false });
  });

  it('tells the coach hunger is normal and fed, and the sleep or workout tip that fits', () => {
    expect(recoveryPromptLines(null)).toEqual([]);
    const sleep = recoveryPromptLines({ reasons: ['short_night'] }).join('\n');
    expect(sleep).toContain('after a short night of sleep');
    expect(sleep).toContain('that is normal, not a slip');
    expect(sleep).toContain('Never suggest eating less');
    expect(sleep).toContain('wind-down');
    expect(sleep).not.toContain('rebuild');
    const both = recoveryPromptLines({ reasons: ['rough_night', 'hard_workout'] }).join('\n');
    expect(both).toContain('after a rough night and a hard workout today or yesterday');
    expect(both).toContain('rebuild');
  });

  it('tells the coach the streak and what today still needs', () => {
    expect(musclePromptLines(null)).toEqual([]);
    expect(musclePromptLines({ weeks: 1, thisWeek: 0, liftedToday: false, muscleToday: false })).toEqual([expect.stringContaining('1 week in a row')]);
    expect(musclePromptLines({ weeks: 3, thisWeek: 1, liftedToday: true, muscleToday: false }).join('\n')).toContain('hitting their protein makes it a muscle day');
    expect(musclePromptLines({ weeks: 3, thisWeek: 2, liftedToday: true, muscleToday: true }).join('\n')).toContain('already a muscle day');
  });

  it('never lets a reply tell them to fight their hunger on a recovery day', () => {
    for (const bad of ['Try to resist the cravings today.', 'Push through the hunger until dinner.', 'Just ignore your appetite for now.', 'Fight those cravings!']) {
      expect(HUNGER_FIGHT.test(bad)).toBe(true);
    }
    for (const fine of ['Cravings run higher today, and that is normal.', 'Feed that hunger with eggs and toast.', 'Resistance bands work great.']) {
      expect(HUNGER_FIGHT.test(fine)).toBe(false);
    }
    const reply = { reply: 'Try to resist the cravings today.', actions: [], suggestions: [], dish: [], remember: [] };
    expect(coachReplySpec({ recovery: true }).check?.(reply)).toBe('fights hunger on a recovery day');
    expect(coachReplySpec({}).check?.(reply)).toBeNull();
  });
});
