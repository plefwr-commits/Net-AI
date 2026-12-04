import type { DayScore } from '@core/dayScore.ts';
import type { MealRecord } from '@core/meals.ts';
import { personaFor, wrappedWeek, wrapWeek } from '@core/weekWrapped.ts';

const TZ = 'America/Chicago';
const MON = '2026-11-23';

function score(date: string, over: Partial<DayScore> = {}): DayScore {
  return {
    date,
    score: 50,
    tier: 'solid',
    parts: { protein: 20, logging: 14, fuel: 10, move: 0, quests: 6 },
    proteinG: 80,
    proteinTargetG: 112,
    mealCount: 2,
    workoutMinutes: 0,
    questsDone: 1,
    questsTotal: 3,
    swaps: 0,
    bestMeal: null,
    boost: null,
    ...over,
  };
}

let n = 0;
function meal(name: string, protein: number, loggedAt: string, source: MealRecord['source'] = 'search'): MealRecord {
  n += 1;
  return {
    id: `m${n}`,
    foodName: name,
    portion: '1 bowl',
    servings: 1,
    caloriesPerServing: 500,
    proteinGPerServing: protein,
    proteinGAtLog: protein,
    isEstimate: false,
    source,
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt,
    timezone: TZ,
  };
}

const base = { weekStart: MON, through: '2026-11-29', timeZone: TZ, sleep: [], sleepMin: 7 };

describe('Week Wrapped (Stage 27)', () => {
  it('picks this week from Sunday 5pm, and last week any other time', () => {
    expect(wrappedWeek('2026-11-29', 17 * 60, 7)).toEqual({ weekStart: MON, through: '2026-11-29' });
    expect(wrappedWeek('2026-11-29', 10 * 60, 7)).toEqual({ weekStart: '2026-11-16', through: '2026-11-22' });
    expect(wrappedWeek('2026-11-30', 8 * 60, 1)).toEqual({ weekStart: MON, through: '2026-11-29' });
    expect(wrappedWeek('2026-12-02', 8 * 60, 3)).toEqual({ weekStart: MON, through: '2026-11-29' });
  });

  it('adds up the week, finds the best day and the signature dish', () => {
    const scores = [
      score('2026-11-23', { proteinG: 120, score: 72, tier: 'strong' }),
      score('2026-11-24', { proteinG: 115, score: 91, tier: 'legendary', workoutMinutes: 30, swaps: 1 }),
      score('2026-11-25', { mealCount: 0, proteinG: 0, score: 0, tier: 'fresh' }),
      score('2026-11-26', { proteinG: 60, score: 40, tier: 'solid', workoutMinutes: 20 }),
      score('2026-11-22', { proteinG: 500, score: 100, tier: 'legendary' }), // the Sunday before: not this week
    ];
    const meals = [
      meal('Chicken bowl', 45, '2026-11-23T13:00:00Z'), // 7am Chicago
      meal('chicken bowl ', 45, '2026-11-24T18:00:00Z'),
      meal('Steak and eggs', 70, '2026-11-24T14:30:00Z', 'idea'), // 8:30am
      meal('Oats', 20, '2026-11-26T20:00:00Z'),
      meal('Pizza', 30, '2026-11-20T20:00:00Z'), // last week
    ];
    const w = wrapWeek({ ...base, scores, meals });
    expect(w.dayCount).toBe(7);
    expect(w.logged).toEqual([true, true, false, true, false, false, false]);
    expect(w.daysLogged).toBe(3);
    expect(w.proteinDays).toBe(2);
    expect(w.totalProteinG).toBe(295);
    expect(w.chickenBreasts).toBe(10);
    expect(w.workoutMinutes).toBe(50);
    expect(w.workoutDays).toBe(2);
    expect(w.flips).toBe(1);
    expect(w.earlyDays).toBe(2);
    expect(w.ideaMeals).toBe(1);
    expect(w.bestDay).toEqual({ date: '2026-11-24', score: 91, tier: 'legendary' });
    expect(w.averageScore).toBe(68);
    expect(w.signatureDish).toEqual({ name: 'Chicken bowl', times: 2 });
    expect(w.topMeal).toEqual({ name: 'Steak and eggs', proteinG: 70 });
    expect(w.averageSleep).toBeNull();
  });

  it('counts only the days so far in a week still going', () => {
    const w = wrapWeek({ ...base, through: '2026-11-25', scores: [score('2026-11-27')], meals: [] });
    expect(w.dayCount).toBe(3);
    expect(w.daysLogged).toBe(0);
    expect(w.persona).toBe('fresh_start');
  });

  it('sleep from the check-ins', () => {
    const sleep = [7.5, 8, 6, 7].map((hours, i) => ({ date: `2026-11-2${3 + i}`, hours }));
    const w = wrapWeek({ ...base, scores: [score(MON)], meals: [], sleep });
    expect(w.averageSleep).toBe(7.1);
    expect(w.goodNights).toBe(3);
  });

  it('names the week after what stood out most', () => {
    const blank = wrapWeek({ ...base, scores: [], meals: [] });
    const p = (over: Partial<typeof blank>) => personaFor({ ...blank, daysLogged: 3, ...over });
    expect(p({ proteinDays: 5 })).toBe('protein_machine');
    expect(p({ workoutDays: 4 })).toBe('mover');
    expect(p({ workoutMinutes: 200 })).toBe('mover');
    expect(p({ ideaMeals: 5 })).toBe('chef');
    expect(p({ flips: 3 })).toBe('flipper');
    expect(p({ earlyDays: 5 })).toBe('early_bird');
    expect(p({ goodNights: 6 })).toBe('dreamer');
    expect(p({ daysLogged: 7 })).toBe('steady');
    // Ties go to protein first.
    expect(p({ proteinDays: 5, flips: 3 })).toBe('protein_machine');
    // A quiet week is a fresh start.
    expect(p({ daysLogged: 2 })).toBe('fresh_start');
    expect(personaFor({ ...blank, daysLogged: 0, flips: 9 })).toBe('fresh_start');
  });
});
