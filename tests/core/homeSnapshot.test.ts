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
