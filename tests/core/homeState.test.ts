import { computeHomeState, emptyDay, type HabitSnapshot } from '@core/homeState.ts';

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

// Wednesday 2026-12-02, so no recap window.
const noon = { date: '2026-12-02', minutes: 12 * 60 };
const open = { trigger: 'app_open' as const, alreadyShownThisOpen: false };

describe('Home state', () => {
  it('starts empty: full max open, protein to go, no streak yet', () => {
    const s = computeHomeState(snap(), noon, open);
    expect(s.targets).toMatchObject({ mode: 'max', calories: 1590, proteinG: 112 });
    expect(s.calorie).toEqual({ kind: 'under', kcal: 1590 });
    expect(s.protein).toEqual({ kind: 'to_go', grams: 112 });
    expect(s.streak.status).toBe('none');
    expect(s.moment).toBeNull();
  });

  it('reflects today, the streak and "Freeze used" together', () => {
    const days = [
      { ...emptyDay('2026-11-29'), mealCount: 3, calories: 1500, proteinG: 90, rewardProteinG: 90 },
      { ...emptyDay('2026-11-30'), mealCount: 3, calories: 1500, proteinG: 90, rewardProteinG: 90 },
      // Tue 12-01 missed: freeze
      { ...emptyDay('2026-12-02'), mealCount: 2, calories: 1710, proteinG: 74, rewardProteinG: 74 },
    ];
    const s = computeHomeState(snap({ days, milestonesShown: ['first_meal'] }), noon, open);
    expect(s.calorie).toEqual({ kind: 'over', kcal: 120 });
    expect(s.orb).toEqual({ fill: 1, tone: 'mint' });
    expect(s.protein).toEqual({ kind: 'to_go', grams: 38 });
    expect(s.streak).toMatchObject({ current: 3, loggedToday: true });
    expect(s.streak.freezeUsedYesterday).toBe(true); // Tuesday was frozen, so Wednesday shows "Freeze used"
  });

  it('never fires a moment for an edit or delete', () => {
    const days = [{ ...emptyDay('2026-12-02'), mealCount: 1, calories: 400, proteinG: 40, rewardProteinG: 40 }];
    expect(computeHomeState(snap({ days }), noon, { trigger: 'meal_changed', alreadyShownThisOpen: false }).moment).toBeNull();
    expect(computeHomeState(snap({ days }), noon, { trigger: 'meal_logged', alreadyShownThisOpen: false }).moment).toEqual({
      type: 'milestone',
      key: 'first_meal',
    });
  });

  it('shows the under-fueled nudge inline after 8pm, never as a moment', () => {
    const days = [{ ...emptyDay('2026-12-02'), mealCount: 2, calories: 700, proteinG: 40, rewardProteinG: 40 }];
    const s = computeHomeState(snap({ days, milestonesShown: ['first_meal'] }), { date: '2026-12-02', minutes: 20 * 60 + 30 }, open);
    expect(s.nudge).toEqual({ day: '2026-12-02', when: 'today' });
    expect(s.moment).toBeNull();
  });

  it('has no recap for a week with nothing in it: the one before someone started, or a break', () => {
    const monday = { date: '2026-11-30', minutes: 9 * 60 };
    const eaten = (date: string) => ({ ...emptyDay(date), mealCount: 2, calories: 1100, proteinG: 60, rewardProteinG: 60 });
    const shown = { milestonesShown: ['first_meal'] as const, signupDay: '2026-11-30' };
    expect(computeHomeState(snap({ days: [], ...shown }), monday, open).moment).toBeNull();
    // Today's first meal isn't last week's, and neither is one from before the break.
    expect(computeHomeState(snap({ days: [eaten('2026-11-30'), eaten('2026-11-15')], ...shown }), monday, open).moment).toBeNull();
    expect(computeHomeState(snap({ days: [eaten('2026-11-29')], ...shown }), monday, open).moment).toEqual({ type: 'weekly_recap', weekStart: '2026-11-23' });
  });

  it('builds the recap when it is the moment', () => {
    const days = [{ ...emptyDay('2026-11-24'), mealCount: 3, calories: 1700, proteinG: 120, rewardProteinG: 120, swapsMade: 1 }];
    const s = computeHomeState(
      snap({ days, swapCount: 1, milestonesShown: ['first_meal', 'first_protein_hit', 'first_swap'] }),
      { date: '2026-11-30', minutes: 9 * 60 },
      open,
    );
    expect(s.moment).toEqual({ type: 'weekly_recap', weekStart: '2026-11-23' });
    expect(s.recap).toMatchObject({ proteinDaysHit: 1, mealsLogged: 3, swapsMade: 1, currentStreak: 0 });
  });
});
