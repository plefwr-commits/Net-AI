import { computeHomeState, emptyDay, type HabitSnapshot } from '@core/homeState.ts';
import type { MilestoneKey } from '@core/milestones.ts';
import { APP_OPEN_MIN_BACKGROUND_MS, isNewAppOpen, type Moment, pickMoment } from '@core/moments.ts';

const all = { milestone: 'first_meal' as MilestoneKey, proteinWinDate: '2026-11-29', recapWeekStart: '2026-11-23' };

describe('pickMoment', () => {
  it('orders milestone, then protein win, then weekly recap', () => {
    const open = { trigger: 'app_open' as const, alreadyShownThisOpen: false };
    expect(pickMoment(all, open)).toEqual({ type: 'milestone', key: 'first_meal' });
    expect(pickMoment({ ...all, milestone: null }, open)).toEqual({ type: 'protein_win', date: '2026-11-29' });
    expect(pickMoment({ ...all, milestone: null, proteinWinDate: null }, open)).toEqual({ type: 'weekly_recap', weekStart: '2026-11-23' });
  });

  it('shows at most one per app open', () => {
    expect(pickMoment(all, { trigger: 'app_open', alreadyShownThisOpen: true })).toBeNull();
    expect(pickMoment(all, { trigger: 'meal_logged', alreadyShownThisOpen: true })).toBeNull();
  });

  it('can fire right after a log, but the recap only on an app open', () => {
    expect(pickMoment({ ...all, milestone: null, proteinWinDate: null }, { trigger: 'meal_logged', alreadyShownThisOpen: false })).toBeNull();
    expect(pickMoment(all, { trigger: 'meal_logged', alreadyShownThisOpen: false })?.type).toBe('milestone');
  });

  it('never fires for an edit or delete', () => {
    expect(pickMoment(all, { trigger: 'meal_changed', alreadyShownThisOpen: false })).toBeNull();
  });
});

describe('app opens', () => {
  it('is a cold start or a return after 5+ minutes away', () => {
    expect(isNewAppOpen(null, 1_000)).toBe(true);
    expect(isNewAppOpen(0, APP_OPEN_MIN_BACKGROUND_MS - 1)).toBe(false);
    expect(isNewAppOpen(0, APP_OPEN_MIN_BACKGROUND_MS)).toBe(true);
  });
});

describe('one full-screen moment per open, across opens (Home state)', () => {
  // Sunday 2026-11-29: the user's first logged meal that day also hit protein,
  // and it is after 6pm, so the recap is due too.
  const snapshot = (): HabitSnapshot => ({
    profile: { goal: 'lose', sex: 'female', birthDate: '1990-01-01', heightCm: 165, weightKg: 70, pregnantOrBreastfeeding: false },
    days: [{ ...emptyDay('2026-11-29'), mealCount: 1, calories: 900, proteinG: 120, rewardProteinG: 120, firstLogMinutes: 1100 }],
    swapCount: 0,
    milestonesShown: [],
    proteinWinDays: [],
    recapWeeks: [],
    nudgeDays: [],
  });

  it('shows milestone, then protein win, then recap, one per open', () => {
    const s = snapshot();
    const shown: Moment[] = [];
    const sundayEvening = { date: '2026-11-29', minutes: 19 * 60 };
    for (let open = 0; open < 5; open++) {
      // Within one open, re-evaluating after the moment was shown gives nothing.
      const first = computeHomeState(s, sundayEvening, { trigger: 'app_open', alreadyShownThisOpen: false }).moment;
      const again = computeHomeState(s, sundayEvening, { trigger: 'meal_logged', alreadyShownThisOpen: true }).moment;
      expect(again).toBeNull();
      if (!first) break;
      shown.push(first);
      if (first.type === 'milestone') s.milestonesShown = [...s.milestonesShown, first.key];
      if (first.type === 'protein_win') s.proteinWinDays = [...s.proteinWinDays, first.date];
      if (first.type === 'weekly_recap') s.recapWeeks = [...s.recapWeeks, first.weekStart];
    }
    expect(shown.map((m) => m.type)).toEqual(['milestone', 'milestone', 'protein_win', 'weekly_recap']);
    expect(shown[0]).toEqual({ type: 'milestone', key: 'first_meal' });
    expect(shown[1]).toEqual({ type: 'milestone', key: 'first_protein_hit' });
  });

  it('lets a protein win that waited expire at midnight', () => {
    const s = snapshot();
    s.milestonesShown = ['first_meal', 'first_protein_hit'];
    const mondayMorning = { date: '2026-11-30', minutes: 8 * 60 };
    const state = computeHomeState(s, mondayMorning, { trigger: 'app_open', alreadyShownThisOpen: false });
    expect(state.moment).toEqual({ type: 'weekly_recap', weekStart: '2026-11-23' });
  });
});
