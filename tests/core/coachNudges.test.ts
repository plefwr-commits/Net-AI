import { type FixedStop, PATH_DAY_START, pathSlotAt, pathSlotStart, proteinPath } from '@core/coachMoves.ts';
import { baseReroll, type NudgeDay, nudgeFor, nudgeIdFor, nudgeSlotFromId } from '@core/coachNudges.ts';
import { addDays } from '@core/days.ts';
import { RECIPES, type RecipePrefs } from '@core/recipes.ts';
import { isStreakSaverId, reminderIdFor } from '@core/reminders.ts';

const anyone: RecipePrefs = { diet: 'any', avoid: [], focus: null };
const TODAY = '2026-12-07';
const LUNCH = 12 * 60 + 30;
const DINNER = 18 * 60;

/** Monday 9:30am: a 32g breakfast logged, 112g to aim for. */
function day(over: Partial<NudgeDay> = {}): NudgeDay {
  return {
    today: TODAY,
    nowMinutes: 9 * 60 + 30,
    todayLogMinutes: [8 * 60],
    todayProteinG: 32,
    targetG: 112,
    prefs: anyone,
    todayReroll: 0,
    fixed: () => [],
    ...over,
  };
}

const recipe = (key: string) => RECIPES.find((r) => r.key === key)!;

describe('the meal windows on the path', () => {
  it('knows which window a time falls in', () => {
    expect(pathSlotAt(60)).toBeNull();
    expect(pathSlotAt(PATH_DAY_START)).toBe('breakfast');
    expect(pathSlotAt(8 * 60)).toBe('breakfast');
    expect(pathSlotAt(LUNCH)).toBe('lunch');
    expect(pathSlotAt(15 * 60)).toBe('snack');
    expect(pathSlotAt(DINNER)).toBe('dinner');
    expect(pathSlotAt(23 * 60)).toBe('late');
    expect(pathSlotAt(25 * 60)).toBe('late');
    expect(pathSlotStart('lunch')).toBe(630);
  });
});

describe('the protein path keeps planned dishes (Plan your week)', () => {
  const planned: FixedStop = { slot: 'dinner', id: 'plan-1', name: 'Grandma lasagna', proteinG: 45 };

  it('puts a planned dish in its meal and picks around it for the rest', () => {
    const path = proteinPath({ appMinutes: 600, mealMinutes: [480], proteinG: 32, targetG: 112, prefs: anyone, fixed: [planned] });
    const dinner = path.stops.find((s) => s.slot === 'dinner')!;
    expect(dinner).toEqual({ slot: 'dinner', now: false, recipeKey: '', proteinG: 45, planned: { id: 'plan-1', name: 'Grandma lasagna' } });
    // Lunch still gets a dish, sized for what the lasagna doesn't cover.
    const lunch = path.stops.find((s) => s.slot === 'lunch')!;
    expect(recipe(lunch.recipeKey).meal).toBe('lunch');
    expect(path.landsAtG).toBe(32 + 45 + lunch.proteinG);
  });

  it('lets planned dishes cover it alone when they get there', () => {
    const path = proteinPath({ appMinutes: 600, mealMinutes: [480], proteinG: 80, targetG: 112, prefs: anyone, fixed: [planned] });
    expect(path.stops).toHaveLength(1);
    expect(path.stops[0].planned?.name).toBe('Grandma lasagna');
    expect(path.landsAtG).toBe(125);
  });

  it("leaves out a planned dish whose meal has passed or already has a meal", () => {
    const passed = proteinPath({ appMinutes: 1300, mealMinutes: [480], proteinG: 32, targetG: 112, prefs: anyone, fixed: [planned] });
    expect(passed.stops.some((s) => s.planned)).toBe(false);
    const eaten = proteinPath({ appMinutes: 600, mealMinutes: [480, 1100], proteinG: 32, targetG: 112, prefs: anyone, fixed: [planned] });
    expect(eaten.stops.some((s) => s.planned)).toBe(false);
  });

  it('is the same path as before without planned dishes', () => {
    const input = { appMinutes: 600, mealMinutes: [480], proteinG: 32, targetG: 112, prefs: anyone };
    expect(proteinPath({ ...input, fixed: [] })).toEqual(proteinPath(input));
  });
});

describe('a coach nudge for a meal reminder', () => {
  it("names today's stop for that meal, the same dish Plan my day shows, and where it gets today", () => {
    const nudge = nudgeFor({ date: TODAY, minutes: LUNCH }, day())!;
    const plan = proteinPath({ appMinutes: 9 * 60 + 30, mealMinutes: [8 * 60], proteinG: 32, targetG: 112, prefs: anyone, reroll: 0 });
    const lunch = plan.stops.find((s) => s.slot === 'lunch')!;
    expect(nudge).toEqual({ slot: 'lunch', stop: lunch, afterG: 32 + lunch.proteinG, targetG: 112 });
    expect(nudge.stop.proteinG).toBeGreaterThan(0);
  });

  it("follows today's reroll", () => {
    const first = nudgeFor({ date: TODAY, minutes: LUNCH }, day())!;
    const rerolled = nudgeFor({ date: TODAY, minutes: LUNCH }, day({ todayReroll: 1 }))!;
    expect(rerolled.stop.recipeKey).not.toBe(first.stop.recipeKey);
  });

  it('names a planned dish when one is planned for that meal', () => {
    const fixed = (date: string): FixedStop[] => (date === TODAY ? [{ slot: 'lunch', id: 'p', name: 'Leftover chili', proteinG: 30 }] : []);
    const nudge = nudgeFor({ date: TODAY, minutes: LUNCH }, day({ fixed }))!;
    expect(nudge.stop.planned).toEqual({ id: 'p', name: 'Leftover chili' });
    expect(nudge.afterG).toBe(62);
  });

  it('has nothing to say once the target is hit, or for a meal already eaten', () => {
    expect(nudgeFor({ date: TODAY, minutes: DINNER }, day({ todayProteinG: 120 }))).toBeNull();
    expect(nudgeFor({ date: TODAY, minutes: LUNCH }, day({ nowMinutes: 13 * 60, todayLogMinutes: [480, 12 * 60] }))).toBeNull();
  });

  it('still names a dish for a meal the current path put elsewhere, as it will stand then', () => {
    // 15g to go at 9:30am: the path is one stop, at lunch. The dinner reminder plans as of dinner.
    const nudge = nudgeFor({ date: TODAY, minutes: DINNER }, day({ todayProteinG: 97 }))!;
    expect(nudge.slot).toBe('dinner');
    expect(nudge.afterG).toBe(97 + nudge.stop.proteinG);
  });

  it("plans a day not started yet from its start, with dishes that turn by date and no 'puts you at'", () => {
    const tomorrow = addDays(TODAY, 1);
    const nudge = nudgeFor({ date: tomorrow, minutes: LUNCH }, day())!;
    const plan = proteinPath({ appMinutes: PATH_DAY_START, mealMinutes: [], proteinG: 0, targetG: 112, prefs: anyone, reroll: baseReroll(tomorrow) });
    expect(nudge).toEqual({ slot: 'lunch', stop: plan.stops.find((s) => s.slot === 'lunch')!, afterG: null, targetG: 112 });
    const week = Array.from({ length: 6 }, (_, i) => nudgeFor({ date: addDays(TODAY, i + 1), minutes: LUNCH }, day())!.stop.recipeKey);
    expect(new Set(week).size).toBeGreaterThan(1);
  });

  it('only suggests dishes that fit how they eat', () => {
    const vegan: RecipePrefs = { diet: 'vegan', avoid: [], focus: null };
    for (let i = 0; i < 7; i++) {
      const nudge = nudgeFor({ date: addDays(TODAY, i), minutes: LUNCH }, day({ prefs: vegan }));
      if (nudge) expect(recipe(nudge.stop.recipeKey).diet).toBe('vegan');
    }
  });

  it('has nothing for a time before the first window, a past day, or no target', () => {
    expect(nudgeFor({ date: TODAY, minutes: 60 }, day())).toBeNull();
    expect(nudgeFor({ date: addDays(TODAY, -1), minutes: LUNCH }, day())).toBeNull();
    expect(nudgeFor({ date: TODAY, minutes: LUNCH }, day({ targetG: 0 }))).toBeNull();
  });
});

describe('nudge ids', () => {
  const base = reminderIdFor(TODAY, LUNCH);

  it('carry the meal, and change with the words', () => {
    const id = nudgeIdFor(base, 'lunch', 'Lunch is up!|Chicken burrito bowl, +42g');
    expect(id.startsWith(`${base}-coach-lunch-`)).toBe(true);
    expect(nudgeSlotFromId(id)).toBe('lunch');
    expect(nudgeIdFor(base, 'lunch', 'Lunch is up!|Chicken burrito bowl, +42g')).toBe(id);
    expect(nudgeIdFor(base, 'lunch', 'Lunch time|How about Chicken burrito bowl?')).not.toBe(id);
    expect(isStreakSaverId(id)).toBe(false);
  });

  it("aren't anything else", () => {
    expect(nudgeSlotFromId(base)).toBeNull();
    expect(nudgeSlotFromId('net-ai-chef-timer-1')).toBeNull();
    expect(nudgeSlotFromId(`${base}-coach-brunch-abc`)).toBeNull();
  });

  it('turns by date for the base reroll', () => {
    expect([0, 1, 2]).toContain(baseReroll(TODAY));
    expect(baseReroll(TODAY)).not.toBe(baseReroll(addDays(TODAY, 1)));
  });
});
