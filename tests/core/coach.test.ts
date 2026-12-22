import { APP_BANNED_WORDS, chooseCoach, type CoachInput, type CoachPick, qualifyingTemplates } from '@core/coach.ts';
import { localTimeToInstant } from '@core/days.ts';
import type { CoachTemplateKey } from '@core/homeSnapshot.ts';
import { emptyDay } from '@core/homeState.ts';
import type { MealRecord } from '@core/meals.ts';

import { coachText } from '@/copy/en-US.ts';

const TZ = 'America/Chicago';
// Wednesday Dec 2: this week is Monday Nov 30 to today.
const TODAY = '2026-12-02';

let n = 0;
function meal(date: string, time: string, foodName: string, protein: number): MealRecord {
  n += 1;
  const [h, m] = time.split(':').map(Number);
  return {
    id: `m-${n}`,
    foodName,
    portion: '1 serving',
    servings: 1,
    caloriesPerServing: 400,
    proteinGPerServing: protein,
    proteinGAtLog: protein,
    isEstimate: true,
    source: 'search',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: localTimeToInstant(date, h * 60 + m, TZ).toISOString(),
    timezone: TZ,
  };
}

/** Day totals made from meals, the way Home builds them. */
function daysOf(meals: MealRecord[]) {
  const byDate = new Map<string, ReturnType<typeof emptyDay>>();
  for (const m of meals) {
    const date = new Date(m.loggedAt).toLocaleDateString('en-CA', { timeZone: TZ });
    const d = byDate.get(date) ?? emptyDay(date);
    d.mealCount += 1;
    d.calories += 400;
    d.proteinG += m.proteinGPerServing;
    d.rewardProteinG += m.proteinGPerServing;
    byDate.set(date, d);
  }
  return [...byDate.values()];
}

function input(meals: MealRecord[], over: Partial<CoachInput> = {}): CoachInput {
  return { today: TODAY, timeZone: TZ, days: daysOf(meals), meals, proteinTargetG: 100, swapCount: 0, shown: new Map(), ...over };
}

const keys = (picks: CoachPick[]) => picks.map((p) => p.key);
const find = <K extends CoachPick['key']>(picks: CoachPick[], key: K) => picks.find((p) => p.key === key) as Extract<CoachPick, { key: K }> | undefined;

describe('coach templates', () => {
  it('says nothing until there are 3 days with logs', () => {
    const two = [meal('2026-11-30', '12:00', 'Chicken bowl', 50), meal('2026-12-01', '12:00', 'Chicken bowl', 50)];
    expect(chooseCoach(input(two, { swapCount: 4 }))).toBeNull();
  });

  it('protein_days: protein hit on 2+ of up to 7 days before today', () => {
    const meals = [meal('2026-11-29', '12:00', 'A', 120), meal('2026-11-30', '12:00', 'B', 60), meal('2026-12-01', '12:00', 'C', 110)];
    expect(find(qualifyingTemplates(input(meals)), 'protein_days')).toEqual({ key: 'protein_days', n: 2, d: 3 });
    expect(coachText({ key: 'protein_days', n: 2, d: 3 })).toEqual({ line: 'You hit protein on 2 of 3 days.', source: 'From the 3 days before today.' });
    const once = [meal('2026-11-29', '12:00', 'A', 120), meal('2026-11-30', '12:00', 'B', 60), meal('2026-12-01', '12:00', 'C', 60)];
    expect(keys(qualifyingTemplates(input(once)))).not.toContain('protein_days');
  });

  it('best_protein_meal: the top meal this week, once there are 5', () => {
    const week = [
      meal('2026-11-30', '08:00', 'Eggs', 20),
      meal('2026-11-30', '12:00', 'Chicken bowl', 48),
      meal('2026-12-01', '08:00', 'Oats', 12),
      meal('2026-12-01', '19:00', 'Salmon plate', 41),
    ];
    expect(keys(qualifyingTemplates(input(week)))).not.toContain('best_protein_meal');
    const five = [...week, meal('2026-12-02', '08:00', 'Yogurt', 18)];
    expect(find(qualifyingTemplates(input(five)), 'best_protein_meal')).toEqual({ key: 'best_protein_meal', meal: 'Chicken bowl', grams: 48 });
    // Last week's meals never count.
    const lastWeek = [...week, meal('2026-11-29', '12:00', 'Steak', 70)];
    expect(keys(qualifyingTemplates(input(lastWeek)))).not.toContain('best_protein_meal');
  });

  it('lunch_rhythm: lunch inside one 2-hour window on 4 of the last 7 days, at the median rounded to 15 minutes', () => {
    const meals = [
      meal('2026-11-25', '12:10', 'Wrap', 30),
      meal('2026-11-26', '12:40', 'Wrap', 30),
      meal('2026-11-27', '13:00', 'Wrap', 30),
      meal('2026-11-29', '12:20', 'Wrap', 30),
      meal('2026-11-30', '14:55', 'Late lunch', 30),
    ];
    expect(find(qualifyingTemplates(input(meals)), 'lunch_rhythm')).toEqual({ key: 'lunch_rhythm', minutes: 12 * 60 + 30 });
    expect(coachText({ key: 'lunch_rhythm', minutes: 750 }).line).toBe('You usually log lunch around 12:30pm. Nice rhythm.');
    // 11:05, 11:40, 12:30, 1:20 and 2:50: no 2-hour window holds 4 of them.
    const scattered = [
      meal('2026-11-25', '11:05', 'Wrap', 30),
      meal('2026-11-26', '11:40', 'Wrap', 30),
      meal('2026-11-27', '13:20', 'Wrap', 30),
      meal('2026-11-28', '14:50', 'Wrap', 30),
      meal('2026-11-29', '12:30', 'Wrap', 30),
    ];
    expect(keys(qualifyingTemplates(input(scattered)))).not.toContain('lunch_rhythm');
  });

  it('swaps, streak and total_meals count what really happened', () => {
    const run = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'].map((d) => meal(d, '12:00', 'Bowl', 30));
    const picks = qualifyingTemplates(input(run, { swapCount: 1 }));
    expect(find(picks, 'swaps')).toEqual({ key: 'swaps', n: 1 });
    expect(coachText({ key: 'swaps', n: 1 }).line).toBe('1 craving flipped so far. Every one counted.');
    expect(find(picks, 'streak')).toEqual({ key: 'streak', n: 4 }); // today has no log yet, so it runs to yesterday
    expect(keys(picks)).not.toContain('total_meals');
    const broken = run.filter((_, i) => i !== 2);
    expect(keys(qualifyingTemplates(input(broken)))).not.toContain('streak');
    const ten = Array.from({ length: 10 }, (_, i) => meal('2026-11-2' + (i % 5), '12:00', 'Bowl', 30));
    expect(find(qualifyingTemplates(input(ten)), 'total_meals')).toEqual({ key: 'total_meals', n: 10 });
  });

  it('protein_breakfast: mornings this week with 25g+ at breakfast (4 to 10:59am)', () => {
    const meals = [
      meal('2026-11-30', '07:30', 'Eggs', 15),
      meal('2026-11-30', '08:00', 'Shake', 15),
      meal('2026-12-01', '10:30', 'Omelet', 28),
      meal('2026-12-02', '11:30', 'Late eggs', 40),
      meal('2026-11-29', '08:00', 'Sunday eggs', 40),
    ];
    expect(find(qualifyingTemplates(input(meals)), 'protein_breakfast')).toEqual({ key: 'protein_breakfast', n: 2 });
  });

  it('top_protein_food: the biggest source over 30 days, by name ignoring case, on 3+ days, after 10 meals', () => {
    const meals = [
      ...['2026-11-20', '2026-11-24', '2026-11-28'].map((d) => meal(d, '12:00', 'chicken breast', 40)),
      meal('2026-12-01', '12:00', 'Chicken Breast', 40),
      meal('2026-11-25', '19:00', 'Steak', 100),
      ...Array.from({ length: 5 }, (_, i) => meal('2026-11-2' + i, '08:00', 'Toast', 5)),
    ];
    expect(find(qualifyingTemplates(input(meals)), 'top_protein_food')).toEqual({ key: 'top_protein_food', food: 'Chicken Breast' });
    expect(keys(qualifyingTemplates(input(meals.slice(0, 9))))).not.toContain('top_protein_food');
  });

  it('never fills in a name the copy rules ban', () => {
    const week = ['Bad food platter', 'Goal bowl', 'Rice', 'Rice', 'Rice'].map((name, i) => meal(i < 3 ? '2026-11-30' : '2026-12-01', '12:00', name, name === 'Rice' ? 5 : 50));
    expect(keys(qualifyingTemplates(input(week)))).not.toContain('best_protein_meal');
  });

  it('never writes a banned word or a negative in any template', () => {
    const samples: CoachPick[] = [
      { key: 'protein_days', n: 3, d: 7 },
      { key: 'best_protein_meal', meal: 'Chicken bowl', grams: 48 },
      { key: 'lunch_rhythm', minutes: 780 },
      { key: 'swaps', n: 12 },
      { key: 'streak', n: 9 },
      { key: 'protein_breakfast', n: 3 },
      { key: 'total_meals', n: 120 },
      { key: 'top_protein_food', food: 'Greek yogurt' },
    ];
    for (const pick of samples) {
      const { line, source } = coachText(pick);
      expect(`${line} ${source}`).not.toMatch(APP_BANNED_WORDS);
      expect(`${line} ${source}`).not.toMatch(/\b(under|weight|missed|only|cheat|guilt)\b/i);
    }
  });
});

describe('choosing the line', () => {
  // Qualifies, in table order: best_protein_meal (6 meals this week), swaps, streak (4 days), total_meals (12 meals),
  // top_protein_food (Bowl on 4 days).
  const meals = [
    ...['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'].flatMap((d) => [meal(d, '17:00', 'Bowl', 30), meal(d, '19:00', 'Bowl', 30), meal(d, '08:00', 'Toast', 5)]),
  ];
  const base = (shown: [string, CoachTemplateKey][]) => input(meals, { swapCount: 2, shown: new Map(shown) });

  it('picks the template shown least recently, never yesterday, and records it', () => {
    expect(chooseCoach(base([]))).toEqual({ pick: { key: 'best_protein_meal', meal: 'Bowl', grams: 30 }, record: true });
    // Never yesterday's, even when it was never shown before that.
    expect(chooseCoach(base([['2026-12-01', 'best_protein_meal']]))?.pick.key).toBe('swaps');
    // Least recently shown wins.
    // (top_protein_food qualifies too: Bowl on 4 days, 12 meals.)
    const history: [string, CoachTemplateKey][] = [
      ['2026-11-26', 'swaps'],
      ['2026-11-28', 'total_meals'],
      ['2026-11-29', 'top_protein_food'],
      ['2026-11-30', 'streak'],
      ['2026-12-01', 'best_protein_meal'],
    ];
    expect(chooseCoach(base(history))?.pick.key).toBe('swaps');
  });

  it("keeps today's line all day, with today's numbers", () => {
    expect(chooseCoach(base([[TODAY, 'total_meals']]))).toEqual({ pick: { key: 'total_meals', n: 12 }, record: false });
  });

  it('shows nothing when no template qualifies, or after flying back to an earlier day', () => {
    const plain = ['2026-11-26', '2026-11-28', '2026-11-30'].map((d) => meal(d, '12:00', 'Bowl', 30));
    expect(chooseCoach(input(plain))).toBeNull();
    expect(chooseCoach(base([['2026-12-03', 'swaps']]))).toBeNull();
  });
});
