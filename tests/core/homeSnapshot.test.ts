import { emptyServerSnapshot, type LocalOp, mergeLocal, type ServerSnapshot, toHabitSnapshot } from '@core/homeSnapshot.ts';
import { computeHomeState } from '@core/homeState.ts';
import { daysFromMeals, mealCalories, mealProtein, type MealRecord, mealRewardProtein, mealsOnDay } from '@core/meals.ts';

const TZ = 'America/Chicago';

let counter = 0;
function meal(over: Partial<MealRecord> = {}): MealRecord {
  counter += 1;
  return {
    id: `m${counter}`,
    foodName: 'Chicken bowl',
    portion: '1 bowl',
    servings: 1,
    caloriesPerServing: 500,
    proteinGPerServing: 40,
    proteinGAtLog: 40,
    isEstimate: true,
    source: 'photo',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: '2026-11-30T18:00:00.000Z', // noon in Chicago
    timezone: TZ,
    ...over,
  };
}

const server = (over: Partial<ServerSnapshot> = {}): ServerSnapshot => ({
  ...emptyServerSnapshot('2026-11-30T20:00:00.000Z'),
  recentFrom: '2026-10-26T20:00:00.000Z',
  ...over,
});

describe('meal math matches the database', () => {
  it('rounds calories to whole numbers and protein to tenths', () => {
    const m = meal({ servings: 1.5, caloriesPerServing: 333, proteinGPerServing: 41 });
    expect(mealCalories(m)).toBe(500);
    expect(mealProtein(m)).toBe(61.5);
  });

  it('counts reward protein as the lower of now and at log', () => {
    expect(mealRewardProtein(meal({ servings: 2, proteinGAtLog: 40 }))).toBe(40);
    expect(mealRewardProtein(meal({ servings: 0.5, proteinGAtLog: 40 }))).toBe(20);
  });

  it('buckets meals into app days (1:30am belongs to the day before)', () => {
    const days = daysFromMeals(
      [
        meal({ loggedAt: '2026-11-30T18:00:00.000Z' }), // Nov 30 noon
        meal({ loggedAt: '2026-12-01T07:30:00.000Z' }), // Dec 1 1:30am -> Nov 30
        meal({ loggedAt: '2026-12-01T08:30:00.000Z', countsAsSwap: true }), // Dec 1 2:30am -> Dec 1
      ],
      TZ,
    );
    expect(days.map((d) => [d.date, d.mealCount, d.calories, d.swapsMade])).toEqual([
      ['2026-11-30', 2, 1000, 0],
      ['2026-12-01', 1, 500, 1],
    ]);
    expect(days[0].firstLogMinutes).toBe(12 * 60);
  });
});

describe('merging the snapshot with local changes', () => {
  it('shows a logged meal before the server has it, and only once after', () => {
    const local = meal();
    const ops: LocalOp[] = [{ kind: 'meal_insert', meal: local }];
    const before = mergeLocal(server(), ops, TZ);
    expect(before.meals.has(local.id)).toBe(true);
    // The next snapshot includes it, while the confirmed op is still layered on top.
    const after = mergeLocal(server({ recentMeals: [local] }), ops, TZ);
    expect(after.meals.size).toBe(1);
    expect(after.days.find((d) => d.date === '2026-11-30')?.mealCount).toBe(1);
  });

  it('applies edits and deletes to totals at once', () => {
    const a = meal();
    const b = meal({ caloriesPerServing: 300, proteinGPerServing: 20, proteinGAtLog: 20 });
    const merged = mergeLocal(
      server({ recentMeals: [a, b] }),
      [
        { kind: 'meal_update', mealId: a.id, servings: 2 },
        { kind: 'meal_delete', mealId: b.id },
      ],
      TZ,
    );
    const day = merged.days.find((d) => d.date === '2026-11-30')!;
    expect(day).toMatchObject({ mealCount: 1, calories: 1000, proteinG: 80, rewardProteinG: 40 });
  });

  it('keeps older days from the server and rebuilds days inside the window', () => {
    const merged = mergeLocal(
      server({
        days: [
          { date: '2026-10-01', mealCount: 3, calories: 1800, proteinG: 90, rewardProteinG: 90, swapsMade: 1, firstLogMinutes: 480 },
          { date: '2026-11-30', mealCount: 9, calories: 9999, proteinG: 1, rewardProteinG: 1, swapsMade: 0, firstLogMinutes: 1 },
        ],
        recentMeals: [meal()],
      }),
      [],
      TZ,
    );
    expect(merged.days.map((d) => [d.date, d.mealCount])).toEqual([
      ['2026-10-01', 3],
      ['2026-11-30', 1],
    ]);
  });

  it('counts swaps from before the window plus swap meals inside it', () => {
    const swapMeal = meal({ source: 'swap', swapId: 's1', swapOption: 1, countsAsSwap: true });
    const merged = mergeLocal(server({ swapCountBefore: 4, recentMeals: [swapMeal] }), [], TZ);
    expect(merged.swapCount).toBe(5);
    expect(mergeLocal(server({ swapCountBefore: 4, recentMeals: [swapMeal] }), [{ kind: 'meal_delete', mealId: swapMeal.id }], TZ).swapCount).toBe(4);
  });

  it('layers "already shown" records so nothing shows twice', () => {
    const merged = mergeLocal(
      server(),
      [
        { kind: 'milestone_shown', key: 'first_meal' },
        { kind: 'moment_seen', momentKind: 'protein_win', periodKey: '2026-11-30' },
        { kind: 'freeze_used', weekStart: '2026-11-23', usedOn: '2026-11-25' },
      ],
      TZ,
    );
    expect(merged.milestonesShown.has('first_meal')).toBe(true);
    expect(merged.momentsSeen.get('protein_win')?.has('2026-11-30')).toBe(true);
    expect(merged.freezeWeeks.has('2026-11-23')).toBe(true);
  });
});

describe('Stage 13: the flip collection and distances', () => {
  const swap = (id: string, key?: string): LocalOp => ({
    kind: 'swap_insert',
    swap: { id, craving: 'pizza', original: { name: 'Pizza', portion: '2 slices', calories: 600, protein_g: 24, fiber_g: 4 }, options: [], recipes: {}, key },
  });

  it("collects the server's flips plus built-in flips logged here, never the original or AI flips", () => {
    const ops: LocalOp[] = [
      swap('s1', 'pizza'),
      { kind: 'meal_insert', meal: meal({ source: 'swap', swapId: 's1', swapOption: 2, countsAsSwap: true }) },
      swap('s2', 'burger'),
      { kind: 'meal_insert', meal: meal({ source: 'swap', swapId: null, swapOption: null }) }, // the original, logged
      { kind: 'meal_insert', meal: meal({ source: 'swap', swapId: 'ai-1', swapOption: 0, countsAsSwap: true }) }, // an AI flip
      swap('s3'), // saved before Stage 13: no key
      { kind: 'meal_insert', meal: meal({ source: 'swap', swapId: 's3', swapOption: 1, countsAsSwap: true }) },
    ];
    const merged = mergeLocal(server({ flipsCollected: [{ key: 'pizza', option: 0 }, { key: 'cake', option: 1 }] }), ops, TZ);
    expect(Object.fromEntries([...merged.flipsCollected].map(([k, v]) => [k, [...v].sort()]))).toEqual({ pizza: [0, 2], cake: [1] });
  });

  it('keeps every workout with a distance, with recent logs and deletes applied', () => {
    const run = (id: string, date: string, km: number) => ({ id, date, activity: 'run' as const, minutes: 30, distanceKm: km });
    const ops: LocalOp[] = [
      {
        kind: 'workout_insert',
        workout: { id: 'w-new', date: '2026-11-30', activity: 'run', intensity: 'hard', minutes: 28, burnLow: 250, burnHigh: 370, burnLogged: 310, loggedAt: '2026-11-30T18:00:00.000Z', distanceKm: 5 },
      },
      { kind: 'workout_delete', workoutId: 'w-gone' },
    ];
    const merged = mergeLocal(server({ distanceWorkouts: [run('w-old', '2025-03-01', 10), run('w-gone', '2026-11-29', 3)] }), ops, TZ);
    expect(merged.distanceWorkouts.map((d) => [d.id, d.distanceKm])).toEqual([
      ['w-old', 10],
      ['w-new', 5],
    ]);
  });

  it('is empty for snapshots cached by older builds', () => {
    const merged = mergeLocal(server(), [], TZ);
    expect(merged.flipsCollected.size).toBe(0);
    expect(merged.distanceWorkouts).toEqual([]);
  });
});

describe('the cookbook (Stage 17)', () => {
  const recipe = (name: string) => ({ name, emoji: null, proteinG: 30, calories: 450, minutes: 15, ingredients: ['eggs'], steps: ['Cook.'] });
  const row = (slug: string, saved: boolean, updatedAt: string) => ({ slug, recipe: recipe(slug), saved, updatedAt });
  const cook = (id: string, slug: string, cookedAt: string) => ({ id, slug, cookedAt });

  it('counts cooks, applies hearts and cooks waiting to save, and puts the latest first', () => {
    const ops: LocalOp[] = [
      { kind: 'cookbook_cook', cook: { ...cook('k2', 'egg-bites', '2026-11-30T18:00:00.000Z'), recipe: recipe('egg-bites') } }, // a retry of a saved cook
      { kind: 'cookbook_cook', cook: { ...cook('k3', 'egg-bites', '2026-12-01T18:00:00.000Z'), recipe: recipe('egg-bites') } },
      { kind: 'cookbook_cook', cook: { ...cook('k4', 'new-dish', '2026-12-01T12:00:00.000Z'), recipe: recipe('new-dish') } },
      { kind: 'cookbook_put', entry: { slug: 'only-saved', recipe: recipe('only-saved'), saved: true, at: '2026-11-29T10:00:00.000Z' } },
      { kind: 'cookbook_put', entry: { slug: 'unsaved', recipe: recipe('unsaved'), saved: false, at: '2026-12-01T13:00:00.000Z' } },
    ];
    const merged = mergeLocal(
      server({
        cookbook: [row('egg-bites', true, '2026-11-01T00:00:00.000Z'), row('unsaved', true, '2026-11-02T00:00:00.000Z'), row('stale', false, '2026-11-03T00:00:00.000Z')],
        cookbookCooks: [cook('k1', 'egg-bites', '2026-11-20T18:00:00.000Z'), cook('k2', 'egg-bites', '2026-11-30T18:00:00.000Z')],
      }),
      ops,
      TZ,
    );
    expect(merged.cookbook.map((e) => [e.slug, e.saved, e.cooks, e.lastCookedAt])).toEqual([
      ['egg-bites', true, 3, '2026-12-01T18:00:00.000Z'], // a cook keeps the heart
      ['new-dish', false, 1, '2026-12-01T12:00:00.000Z'],
      ['only-saved', true, 0, null],
    ]); // 'unsaved' (heart off, never cooked) and 'stale' drop out
  });

  it('is empty for snapshots cached by older builds', () => {
    expect(mergeLocal(server(), [], TZ).cookbook).toEqual([]);
  });
});

describe('optimistic Home state', () => {
  const profile = { goal: 'lose' as const, sex: 'female' as const, birthDate: '1996-06-15', heightCm: 165, weightKg: 70, pregnantOrBreastfeeding: false };
  const noon = { date: '2026-11-30', minutes: 12 * 60 };

  it('updates the orb, ring and streak the moment a meal is logged', () => {
    const empty = computeHomeState(toHabitSnapshot(profile, mergeLocal(server(), [], TZ)), noon, { trigger: 'meal_changed', alreadyShownThisOpen: true });
    expect(empty.calorie).toEqual({ kind: 'under', kcal: 1590 });
    const logged = mergeLocal(server(), [{ kind: 'meal_insert', meal: meal() }], TZ);
    const s = computeHomeState(toHabitSnapshot(profile, logged), noon, { trigger: 'meal_logged', alreadyShownThisOpen: false });
    expect(s.calorie).toEqual({ kind: 'under', kcal: 1090 });
    expect(s.protein).toEqual({ kind: 'to_go', grams: 72 });
    expect(s.streak.current).toBe(1);
    expect(s.moment).toEqual({ type: 'milestone', key: 'first_meal' });
  });

  it("lists today's meals in the order they were logged", () => {
    const later = meal({ loggedAt: '2026-11-30T23:00:00.000Z' });
    const earlier = meal({ loggedAt: '2026-11-30T14:00:00.000Z' });
    expect(mealsOnDay([later, earlier], '2026-11-30', TZ).map((m) => m.id)).toEqual([earlier.id, later.id]);
  });
});
