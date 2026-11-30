import { computeTargets } from '@core/nutrition.ts';

import type { Profile } from '@/profile/profile.ts';
import { draftFromProfile, planFromDraft, type PlanDeps, savePlan } from '@/settings/plan.ts';
import { switchUnits } from '@/screens/setup/setupFlow.ts';

const TODAY = '2026-11-30';

const current: Profile = {
  goal: 'lose',
  sex: 'female',
  birthDate: '1996-06-15',
  heightCm: 165.1,
  weightKg: 69.9,
  pregnantOrBreastfeeding: false,
  unitPreference: 'imperial',
  reminderEnabled: false,
  targetWeightKg: null,
  pace: 'steady',
  paceCardDismissed: false,
  createdAt: '2026-11-01T15:00:00.000Z',
};

function deps(over: Partial<PlanDeps> = {}) {
  const saved: Profile[] = [];
  const cached: Profile[] = [];
  const d: PlanDeps = {
    today: TODAY,
    userId: 'user-1',
    saveProfile: async (_id, p) => {
      saved.push(p);
      return { ...p };
    },
    cacheProfile: async (p) => {
      cached.push(p);
    },
    ...over,
  };
  return { d, saved, cached };
}

describe('the Plan editor', () => {
  it('fills the form from the saved profile, in either unit', () => {
    expect(draftFromProfile(current)).toMatchObject({ goal: 'lose', weight: '154', heightFt: '5', heightIn: '5', birthYear: '1996', birthMonth: '06', birthDay: '15' });
    expect(draftFromProfile(current, 'metric')).toMatchObject({ unit: 'metric', weight: '69.9', heightCm: '165' });
  });

  it('saving untouched fields changes nothing, even after a unit round trip', async () => {
    const draft = switchUnits(switchUnits(draftFromProfile(current), 'metric'), 'imperial');
    const check = planFromDraft(draft, current, TODAY);
    expect(check).toEqual({ status: 'ok', profile: current });
    const { d, saved } = deps();
    const result = await savePlan(draftFromProfile(current), current, d);
    expect(result.status).toBe('saved');
    expect(saved).toHaveLength(0); // nothing to send
  });

  it('recalculates the max and protein from a new weight, and keeps the other settings', async () => {
    const { d, saved, cached } = deps();
    const result = await savePlan({ ...draftFromProfile(current), weight: '180' }, current, d);
    if (result.status !== 'saved') throw new Error(result.status);
    expect(saved[0]).toMatchObject({ weightKg: 81.6, heightCm: 165.1, reminderEnabled: false, pace: 'steady', createdAt: current.createdAt });
    expect(cached).toEqual([result.profile]);
    expect(result.before).toEqual(computeTargets(current, TODAY));
    expect(result.after).toEqual(computeTargets(saved[0], TODAY));
    expect(result.after.calories).toBeGreaterThan(result.before.calories);
    expect(result.after.proteinG).toBeGreaterThan(result.before.proteinG);
  });

  it('switches a max to a target for Gain', async () => {
    const { d } = deps();
    const result = await savePlan({ ...draftFromProfile(current), goal: 'gain' }, current, d);
    if (result.status !== 'saved') throw new Error(result.status);
    expect(result.before.mode).toBe('max');
    expect(result.after.mode).toBe('target');
  });

  it('keeps the age rule: a birth date under 18 is not saved', async () => {
    const { d, saved } = deps();
    const result = await savePlan({ ...draftFromProfile(current), birthYear: '2010' }, current, d);
    expect(result).toEqual({ status: 'blocked_age' });
    expect(saved).toHaveLength(0);
  });

  it('keeps the pregnancy rule: Lose must change to Maintain or Gain first', async () => {
    const { d, saved } = deps();
    const pregnantLose = { ...draftFromProfile(current), pregnantOrBreastfeeding: true };
    expect(await savePlan(pregnantLose, current, d)).toEqual({ status: 'pick_goal' });
    const result = await savePlan({ ...pregnantLose, goal: 'maintain' }, current, d);
    expect(result.status).toBe('saved');
    expect(saved[0]).toMatchObject({ goal: 'maintain', pregnantOrBreastfeeding: true });
  });

  it('drops the pregnancy answer for Male, and rejects fields out of range', async () => {
    const { d, saved } = deps();
    const male = await savePlan({ ...draftFromProfile(current), sex: 'male', pregnantOrBreastfeeding: true }, current, d);
    expect(male.status).toBe('saved');
    expect(saved[0]).toMatchObject({ sex: 'male', pregnantOrBreastfeeding: false });
    expect(await savePlan({ ...draftFromProfile(current), weight: '20' }, current, d)).toEqual({ status: 'invalid' });
  });

  it('reports a failed save and caches nothing', async () => {
    const { d, cached } = deps({
      saveProfile: async () => {
        throw new Error('offline');
      },
    });
    expect(await savePlan({ ...draftFromProfile(current), weight: '170' }, current, d)).toEqual({ status: 'failed' });
    expect(cached).toHaveLength(0);
  });
});
