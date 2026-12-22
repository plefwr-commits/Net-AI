import { computeTargets } from '@core/nutrition.ts';

import type { Profile } from '@/profile/profile.ts';
import {
  draftFromProfile,
  paceDraftFromProfile,
  paceSection,
  planFromDraft,
  type PlanDeps,
  isUnchanged,
  savePlan as savePlanWithPace,
  switchTargetUnits,
} from '@/settings/plan.ts';
import type { SetupDraft } from '@/screens/setup/setupFlow.ts';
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
  activityLevel: 'light',
  burnShare: 50,
  homeStyle: 'rings',
  calorieView: 'classic',
  theme: 'lime',
  displayName: null,
  focus: null,
  diet: 'any',
  avoid: [],
  practices: [],
  kitchens: [],
  createdAt: '2026-11-01T15:00:00.000Z',
};

/** The body-only save (Stage 1), with the dial left where the profile has it. */
const savePlan = (draft: SetupDraft, profile: Profile, d: PlanDeps) => savePlanWithPace(draft, paceDraftFromProfile(profile), profile, d);

function deps(over: Partial<PlanDeps> = {}) {
  const saved: Profile[] = [];
  const cached: Profile[] = [];
  const events: [string, unknown][] = [];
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
    track: (event, props) => {
      events.push([event, props]);
    },
    ...over,
  };
  return { d, saved, cached, events };
}

describe('the Plan editor', () => {
  it('fills the form from the saved profile, in either unit', () => {
    expect(draftFromProfile(current)).toMatchObject({ goal: 'lose', weight: '154', heightFt: '5', heightIn: '5', birthYear: '1996', birthMonth: '6', birthDay: '15' });
    // The wheels know June as 6 and the 5th as 5. A zero in front once opened Plan on January.
    expect(draftFromProfile({ ...current, birthDate: '1996-03-05' })).toMatchObject({ birthMonth: '3', birthDay: '5' });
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

  it('saves a new activity level, raises the max to match, and tracks it once', async () => {
    const { d, saved, events } = deps();
    const draft = draftFromProfile(current);
    expect(draft.activity).toBe('light');
    const result = await savePlan({ ...draft, activity: 'active' }, current, d);
    if (result.status !== 'saved') throw new Error(result.status);
    expect(saved[0].activityLevel).toBe('active');
    expect(result.after.calories).toBeGreaterThan(result.before.calories);
    expect(events).toEqual([['activity_level_set', { level: 'active' }]]);
    // Picking the same level again is no change.
    expect(isUnchanged({ ...current, activityLevel: 'active' }, { ...current, activityLevel: 'active' })).toBe(true);
    expect(isUnchanged({ ...current, activityLevel: 'active' }, current)).toBe(false);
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

describe('the Pace Dial in the Plan editor', () => {
  const lose = draftFromProfile(current);

  it('is hidden for Maintain and while pregnant or breastfeeding', () => {
    expect(paceSection({ ...current, goal: 'maintain' }, { target: '', pace: 'steady' }, 'imperial', TODAY)).toEqual({ kind: 'hidden' });
    expect(paceSection({ ...current, goal: 'gain', pregnantOrBreastfeeding: true }, { target: '', pace: 'steady' }, 'imperial', TODAY)).toEqual({
      kind: 'hidden',
    });
  });

  it('offers a neutral line, not a dial, when no target fits', () => {
    expect(paceSection({ ...current, weightKg: 50 }, { target: '', pace: 'steady' }, 'imperial', TODAY)).toEqual({ kind: 'no_range' });
  });

  it('checks the target against the limits in the user units, and works out the window', () => {
    const open = paceSection(current, { target: '140', pace: 'steady' }, 'imperial', TODAY);
    if (open.kind !== 'open') throw new Error(open.kind);
    expect(open.range).toEqual({ min: 112, max: 153 });
    expect(open.target).toBe('ok');
    expect(open.selected).toMatchObject({ pace: 'steady', calories: 1590 });
    expect(open.arrival).toMatchObject({ part: 'early', month: 4, year: 2027 }); // 6.4 kg at 400 a day: 124 days, Apr 3
    const out = paceSection(current, { target: '160', pace: 'steady' }, 'imperial', TODAY);
    expect(out).toMatchObject({ kind: 'open', target: 'out_of_range', arrival: null });
  });

  it('converts a typed target when the units switch', () => {
    expect(switchTargetUnits('140', 'imperial', 'metric')).toBe('63.5');
    expect(switchTargetUnits('63.5', 'metric', 'imperial')).toBe('140');
  });

  it('saves a first target and pace, and says so', async () => {
    const { d, saved, events } = deps();
    const result = await savePlanWithPace(lose, { target: '140', pace: 'fast' }, current, d);
    if (result.status !== 'saved') throw new Error(result.status);
    expect(saved[0]).toMatchObject({ targetWeightKg: 63.5, pace: 'fast' });
    expect(result.after.calories).toBe(1390);
    expect(events).toEqual([['target_weight_set', undefined], ['pace_set', { pace: 'fast' }]]);
  });

  it('reports a pace change on an existing plan', async () => {
    const planned = { ...current, targetWeightKg: 63.5, pace: 'fast' as const };
    const { d, events } = deps();
    await savePlanWithPace(draftFromProfile(planned), { target: '140', pace: 'relaxed' }, planned, d);
    expect(events).toEqual([['pace_changed', { from: 'fast', to: 'relaxed' }]]);
  });

  it('will not save a target out of range', async () => {
    const { d, saved } = deps();
    expect(await savePlanWithPace(lose, { target: '160', pace: 'steady' }, current, d)).toEqual({ status: 'invalid' });
    expect(saved).toHaveLength(0);
  });

  it('switches to Maintain, calmly, when a new weight reaches the target', async () => {
    const planned = { ...current, targetWeightKg: 63.5, pace: 'fast' as const };
    const { d, saved, events } = deps();
    const result = await savePlanWithPace({ ...draftFromProfile(planned), weight: '139' }, paceDraftFromProfile(planned), planned, d);
    if (result.status !== 'saved') throw new Error(result.status);
    expect(result.change).toBe('target_reached');
    expect(saved[0]).toMatchObject({ goal: 'maintain', targetWeightKg: null, pace: 'steady' });
    expect(result.after.mode).toBe('max');
    expect(events).toEqual([['target_reached', undefined]]);
  });

  it('clears the target and pace when pregnancy is turned on', async () => {
    const planned = { ...current, goal: 'gain' as const, targetWeightKg: 75, pace: 'fast' as const };
    const { d, saved } = deps();
    await savePlanWithPace({ ...draftFromProfile(planned), pregnantOrBreastfeeding: true }, paceDraftFromProfile(planned), planned, d);
    expect(saved[0]).toMatchObject({ pregnantOrBreastfeeding: true, targetWeightKg: null, pace: 'steady' });
  });
});
