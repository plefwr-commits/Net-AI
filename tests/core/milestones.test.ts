import { emptyDay } from '@core/homeState.ts';
import {
  earnedMilestones,
  MILESTONE_KEYS,
  type MilestoneKey,
  milestoneStats,
  type MilestoneStats,
  nextMilestone,
} from '@core/milestones.ts';
import type { DayTotals } from '@core/types.ts';

const stats = (over: Partial<MilestoneStats> = {}): MilestoneStats => ({
  totalMeals: 0,
  proteinDays: [],
  swapCount: 0,
  bestStreak: 0,
  ...over,
});

describe('milestones', () => {
  it('is exactly the agreed list', () => {
    expect([...MILESTONE_KEYS]).toEqual([
      'first_meal',
      'first_protein_hit',
      'protein_3_in_week',
      'first_swap',
      'swaps_10',
      'meals_50',
      'streak_7',
      'streak_30',
    ]);
  });

  it('each fires exactly once, in order, as a user progresses', () => {
    const shown = new Set<MilestoneKey>();
    const fired: MilestoneKey[] = [];
    const journey: MilestoneStats[] = [
      stats({ totalMeals: 1, bestStreak: 1 }),
      stats({ totalMeals: 4, bestStreak: 2, proteinDays: ['2026-11-02'] }),
      stats({ totalMeals: 9, bestStreak: 4, proteinDays: ['2026-11-02', '2026-11-03', '2026-11-05'], swapCount: 1 }),
      stats({ totalMeals: 30, bestStreak: 8, proteinDays: ['2026-11-02', '2026-11-03', '2026-11-05'], swapCount: 10 }),
      stats({ totalMeals: 60, bestStreak: 31, proteinDays: ['2026-11-02', '2026-11-03', '2026-11-05'], swapCount: 12 }),
    ];
    for (const step of journey) {
      // Several opens per step: whatever is pending shows one at a time, then never again.
      for (let open = 0; open < 10; open++) {
        const key = nextMilestone(step, shown);
        if (!key) break;
        fired.push(key);
        shown.add(key);
      }
    }
    expect([...fired].sort()).toEqual([...MILESTONE_KEYS].sort());
    expect(new Set(fired).size).toBe(fired.length);
    expect(nextMilestone(journey[journey.length - 1], shown)).toBeNull();
  });

  it('shows several pending milestones one at a time, in priority order', () => {
    const everything = stats({
      totalMeals: 60,
      bestStreak: 31,
      proteinDays: ['2026-11-02', '2026-11-03', '2026-11-05'],
      swapCount: 12,
    });
    const shown = new Set<MilestoneKey>();
    const order: MilestoneKey[] = [];
    for (let key = nextMilestone(everything, shown); key; key = nextMilestone(everything, shown)) {
      order.push(key);
      shown.add(key);
    }
    expect(order).toEqual([...MILESTONE_KEYS]);
  });

  it('needs the 3 protein days inside one Monday-to-Sunday week', () => {
    // Sat, Sun, then Mon of the next week: not one week.
    expect(earnedMilestones(stats({ proteinDays: ['2026-11-07', '2026-11-08', '2026-11-09'] }))).not.toContain('protein_3_in_week');
    expect(earnedMilestones(stats({ proteinDays: ['2026-11-09', '2026-11-11', '2026-11-15'] }))).toContain('protein_3_in_week');
  });

  it('none are based on calories: the same logging earns the same milestones at any calorie level', () => {
    const base: DayTotals[] = Array.from({ length: 12 }, (_, i) => ({
      ...emptyDay(`2026-11-${String(i + 2).padStart(2, '0')}`),
      mealCount: 5,
      proteinG: 130,
      rewardProteinG: 130,
    }));
    const results = [0, 800, 1500, 2600, 6000].map((calories) =>
      earnedMilestones(
        milestoneStats({ days: base.map((d) => ({ ...d, calories })), proteinTargetG: 120, swapCount: 2, bestStreak: 12 }),
      ),
    );
    for (const r of results) expect(r).toEqual(results[0]);
    expect(Object.keys(stats())).not.toEqual(expect.arrayContaining(['calories']));
    for (const key of MILESTONE_KEYS) expect(key).not.toMatch(/cal|kcal|under|max|less/i);
  });

  it('counts only meals that still exist (deleted meals no longer count)', () => {
    const days: DayTotals[] = [{ ...emptyDay('2026-11-02'), mealCount: 49 }];
    expect(earnedMilestones(milestoneStats({ days, proteinTargetG: 120, swapCount: 0, bestStreak: 1 }))).not.toContain('meals_50');
  });

  it('counts protein days by reward protein, so editing a portion up never earns one', () => {
    const days: DayTotals[] = [{ ...emptyDay('2026-11-02'), mealCount: 2, proteinG: 150, rewardProteinG: 90 }];
    expect(milestoneStats({ days, proteinTargetG: 120, swapCount: 0, bestStreak: 1 }).proteinDays).toEqual([]);
  });
});
