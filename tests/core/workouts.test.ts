import { emptyServerSnapshot, type LocalOp, mergeLocal, toHabitSnapshot } from '@core/homeSnapshot.ts';
import { computeHomeState, type HabitSnapshot } from '@core/homeState.ts';
import { computeTargets } from '@core/nutrition.ts';
import {
  BURN_SHARE_OPTIONS,
  burnOnDay,
  DEFAULT_BURN_SHARE,
  estimateBurn,
  INTENSITIES,
  isValidMinutes,
  MET,
  WORKOUT_ACTIVITIES,
  workoutBonusKcal,
  type WorkoutRecord,
} from '@core/workouts.ts';

const TODAY = '2026-12-02';
const noon = { date: TODAY, minutes: 12 * 60 };
const ctx = { trigger: 'meal_changed' as const, alreadyShownThisOpen: true };

const profile = {
  goal: 'lose' as const,
  sex: 'female' as const,
  birthDate: '1996-06-15',
  heightCm: 165,
  weightKg: 70,
  pregnantOrBreastfeeding: false,
};

const snap = (over: Partial<HabitSnapshot> = {}): HabitSnapshot => ({
  profile,
  days: [],
  swapCount: 0,
  milestonesShown: [],
  proteinWinDays: [],
  recapWeeks: [],
  nudgeDays: [],
  ...over,
});

function workout(over: Partial<WorkoutRecord> = {}): WorkoutRecord {
  return {
    id: 'w-1',
    date: TODAY,
    activity: 'run',
    intensity: 'moderate',
    minutes: 30,
    burnLow: 250,
    burnHigh: 370,
    burnLogged: 310,
    loggedAt: '2026-12-02T13:00:00.000Z',
    ...over,
  };
}

describe('the burn estimate', () => {
  it('is (MET - 1) x kg x hours, rounded to 10, with an 80% to 120% range', () => {
    // run, moderate: (9.8 - 1) x 70 x 0.5 = 308
    expect(estimateBurn({ activity: 'run', intensity: 'moderate', minutes: 30, weightKg: 70 })).toEqual({ low: 250, high: 370, logged: 310 });
    // walk, easy, 45 min, 90 kg: 1.8 x 90 x 0.75 = 121.5
    expect(estimateBurn({ activity: 'walk', intensity: 'easy', minutes: 45, weightKg: 90 })).toEqual({ low: 100, high: 150, logged: 120 });
  });

  it('rises with effort for every activity, and with minutes and weight', () => {
    for (const a of WORKOUT_ACTIVITIES) {
      const [easy, moderate, hard] = INTENSITIES.map((i) => MET[a][i]);
      expect(easy).toBeLessThan(moderate);
      expect(moderate).toBeLessThan(hard);
      expect(easy).toBeGreaterThan(1);
    }
    const base = { activity: 'bike' as const, intensity: 'moderate' as const, minutes: 30, weightKg: 70 };
    expect(estimateBurn({ ...base, minutes: 60 }).logged).toBeGreaterThan(estimateBurn(base).logged);
    expect(estimateBurn({ ...base, weightKg: 100 }).logged).toBeGreaterThan(estimateBurn(base).logged);
  });

  it('accepts 5 to 300 whole minutes', () => {
    expect([4, 5, 300, 301, 30.5].map(isValidMinutes)).toEqual([false, true, true, false, false]);
  });
});

describe('what workouts add to the max', () => {
  it('adds the share of the burn, rounded to 10, and never takes anything away', () => {
    expect(DEFAULT_BURN_SHARE).toBe(50);
    expect(BURN_SHARE_OPTIONS).toEqual([0, 50, 100]);
    expect(workoutBonusKcal(310, 50)).toBe(160); // 155 rounds to 160
    expect(workoutBonusKcal(310, 100)).toBe(310);
    expect(workoutBonusKcal(310, 0)).toBe(0);
    expect(workoutBonusKcal(-50, 50)).toBe(0);
    expect(workoutBonusKcal(310, 250)).toBe(310); // a share is never over 100%
  });

  it("counts only that app day's workouts", () => {
    const list = [workout(), workout({ id: 'w-2', burnLogged: 100 }), workout({ id: 'w-3', date: '2026-12-01', burnLogged: 500 })];
    expect(burnOnDay(list, TODAY)).toBe(410);
    expect(burnOnDay(list, '2026-12-01')).toBe(500);
  });

  it("raises today's max on Home by the bonus, and only today's", () => {
    const base = computeTargets(profile, TODAY).calories; // 1,590
    const s = computeHomeState(snap({ workouts: [workout(), workout({ id: 'old', date: '2026-12-01', burnLogged: 900 })] }), noon, ctx);
    expect(s.workoutBonus).toBe(160);
    expect(s.targets.calories).toBe(base + 160);
    expect(s.calorie).toEqual({ kind: 'under', kcal: base + 160 });
  });

  it("follows the user's share: All adds it all, Off adds nothing", () => {
    const all = computeHomeState(snap({ profile: { ...profile, burnShare: 100 }, workouts: [workout()] }), noon, ctx);
    expect(all.workoutBonus).toBe(310);
    const off = computeHomeState(snap({ profile: { ...profile, burnShare: 0 }, workouts: [workout()] }), noon, ctx);
    expect(off.workoutBonus).toBe(0);
    expect(off.targets.calories).toBe(computeTargets(profile, TODAY).calories);
  });

  it('raises a Gain target too, and still adds for pregnant or breastfeeding users (it can only raise)', () => {
    const gain = { ...profile, goal: 'gain' as const };
    expect(computeHomeState(snap({ profile: gain, workouts: [workout()] }), noon, ctx).targets.calories).toBe(computeTargets(gain, TODAY).calories + 160);
    const pregnant = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };
    expect(computeHomeState(snap({ profile: pregnant, workouts: [workout()] }), noon, ctx).workoutBonus).toBe(160);
  });
});

describe('workouts offline', () => {
  it('shows a logged workout at once and takes a deleted one back off', () => {
    const server = { ...emptyServerSnapshot('2026-12-02T00:00:00.000Z'), recentWorkouts: [workout()] };
    const logged: LocalOp = { kind: 'workout_insert', workout: workout({ id: 'w-new', burnLogged: 200 }) };
    const merged = mergeLocal(server, [logged], 'America/Chicago');
    expect([...merged.workouts.keys()]).toEqual(['w-1', 'w-new']);
    // Re-applying an insert the server already has changes nothing.
    expect(mergeLocal(server, [{ kind: 'workout_insert', workout: workout({ burnLogged: 999 }) }], 'America/Chicago').workouts.get('w-1')?.burnLogged).toBe(310);

    const deleted = mergeLocal(server, [logged, { kind: 'workout_delete', workoutId: 'w-1' }], 'America/Chicago');
    const s = computeHomeState(toHabitSnapshot(profile, deleted), noon, ctx);
    expect(s.workoutBonus).toBe(100);
  });

  it('reads snapshots cached before workouts existed', () => {
    const old = emptyServerSnapshot('2026-12-02T00:00:00.000Z');
    delete old.recentWorkouts;
    expect(mergeLocal(old, [], 'America/Chicago').workouts.size).toBe(0);
  });
});
