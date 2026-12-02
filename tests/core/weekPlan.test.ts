import { dishOn, fillWeek, parsePlan, type PlannedDish, type PlanRecipe, planDates, plannedProtein, prunePlan, slotForMeal, swapDish, weekProgress } from '@core/weekPlan.ts';

const TODAY = '2026-12-02';
const r = (name: string, proteinG = 30): PlanRecipe => ({ name, proteinG, calories: 500, minutes: 20, ingredients: [`${name} stuff`], steps: ['Cook it.'] });
let n = 0;
const newId = () => `d${++n}`;

describe('planning the week', () => {
  it('is today and the six days after', () => {
    expect(planDates(TODAY)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08']);
  });

  it('fills every empty day with a different dish, cookbook favorites first', () => {
    const existing: PlannedDish = { id: 'x', date: '2026-12-04', slot: 'dinner', recipe: r('Salmon bowl'), cooked: false };
    const added = fillWeek({
      plan: [existing],
      today: TODAY,
      slot: 'dinner',
      favorites: [r('Egg bites'), r('Pesto pizza')],
      recipes: ['Salmon bowl', 'Chili', 'Curry', 'Tacos', 'Stir fry', 'Pasta'].map((x) => r(x)),
      newId,
    });
    expect(added).toHaveLength(6);
    expect(added.map((d) => d.date)).not.toContain('2026-12-04');
    expect(added.slice(0, 2).map((d) => d.recipe.name)).toEqual(['Egg bites', 'Pesto pizza']);
    const names = added.map((d) => d.recipe.name);
    expect(new Set(names).size).toBe(6);
    expect(names).not.toContain('Salmon bowl'); // already in the week
  });

  it('repeats only when it runs out, and fills nothing with nothing to pick', () => {
    const added = fillWeek({ plan: [], today: TODAY, slot: 'breakfast', favorites: [], recipes: [r('Oats'), r('Eggs')], newId });
    expect(added).toHaveLength(7);
    expect(fillWeek({ plan: [], today: TODAY, slot: 'lunch', favorites: [], recipes: [], newId })).toEqual([]);
  });

  it('swaps to the next dish not already in the week', () => {
    const plan: PlannedDish[] = [
      { id: 'a', date: TODAY, slot: 'dinner', recipe: r('Chili'), cooked: false },
      { id: 'b', date: '2026-12-03', slot: 'dinner', recipe: r('Curry'), cooked: false },
    ];
    const pool = ['Chili', 'Curry', 'Tacos'].map((x) => r(x));
    expect(swapDish(plan, plan[0], pool, TODAY)?.name).toBe('Tacos');
    expect(swapDish(plan, plan[0], pool.slice(0, 2), TODAY)).toBeNull();
  });

  it('counts the week, its protein, drops old days, and maps the meal now', () => {
    const plan: PlannedDish[] = [
      { id: 'a', date: TODAY, slot: 'dinner', recipe: r('Chili', 40), cooked: true },
      { id: 'b', date: TODAY, slot: 'lunch', recipe: r('Wrap', 35), cooked: false },
      { id: 'c', date: '2026-12-03', slot: 'dinner', recipe: r('Curry'), cooked: false },
      { id: 'old', date: '2026-11-20', slot: 'dinner', recipe: r('Old'), cooked: true },
    ];
    expect(weekProgress(plan, TODAY, 'dinner')).toEqual({ planned: 2, cooked: 1, days: 7 });
    expect(plannedProtein(plan, TODAY)).toBe(75);
    expect(prunePlan(plan, TODAY).map((d) => d.id)).toEqual(['a', 'b', 'c']);
    expect(dishOn(plan, TODAY, 'lunch')?.id).toBe('b');
    expect(slotForMeal('dinner')).toBe('dinner');
    expect(slotForMeal('snack')).toBeNull();
  });

  it('reads a stored plan, dropping anything broken', () => {
    expect(parsePlan('x')).toEqual([]);
    expect(
      parsePlan([
        { id: 'a', date: TODAY, slot: 'dinner', cooked: true, recipe: { name: 'Chili', proteinG: 40, calories: 500, minutes: 30, ingredients: ['beans', 3], steps: ['Cook.'] } },
        { id: 'b', date: 'tomorrow', slot: 'dinner', recipe: { name: 'X', steps: [] } },
        { id: 'c', date: TODAY, slot: 'brunch', recipe: { name: 'X', steps: [] } },
      ]),
    ).toEqual([{ id: 'a', date: TODAY, slot: 'dinner', cooked: true, recipe: { name: 'Chili', emoji: null, proteinG: 40, calories: 500, minutes: 30, ingredients: ['beans'], steps: ['Cook.'] } }]);
  });
});
