import { computeTargets } from '@core/nutrition.ts';
import type { Goal, Sex } from '@core/types.ts';

import {
  canContinue,
  completeAboutYou,
  emptyDraft,
  needsGoalChange,
  parseDraft,
  profileFromDraft,
  type SetupDeps,
  type SetupDraft,
  switchUnits,
} from '@/screens/setup/setupFlow.ts';

const TODAY = '2026-11-30';

/** 30 years old, 154 lb (69.9 kg), 5 ft 5 in (165.1 cm). */
const filled = (over: Partial<SetupDraft> = {}): SetupDraft => ({
  ...emptyDraft,
  goal: 'lose',
  sex: 'female',
  birthMonth: '06',
  birthDay: '15',
  birthYear: '1996',
  weight: '154',
  heightFt: '5',
  heightIn: '5',
  ...over,
});

function fakeDeps() {
  const calls: string[] = [];
  const events: [string, unknown][] = [];
  const deps: SetupDeps = {
    today: TODAY,
    ensureGuest: async () => {
      calls.push('ensureGuest');
      return { userId: 'guest-1' };
    },
    saveProfile: async (_userId, profile) => {
      calls.push('saveProfile');
      return { ...profile, createdAt: '2026-11-30T15:00:00Z' };
    },
    cacheProfile: async () => {
      calls.push('cacheProfile');
    },
    track: (event, props) => {
      events.push([event, props]);
    },
  };
  return { deps, calls, events };
}

describe('Setup: age check before any record', () => {
  it('blocks 17: no guest is created, nothing is saved, one anonymous event', async () => {
    const { deps, calls, events } = fakeDeps();
    const result = await completeAboutYou(filled({ birthMonth: '12', birthDay: '01', birthYear: '2008' }), deps);
    expect(result).toEqual({ status: 'blocked_age' });
    expect(calls).toEqual([]);
    expect(events).toEqual([['setup_blocked_age', undefined]]);
  });

  it('lets 18 through: guest first, then the profile, then setup_done', async () => {
    const { deps, calls, events } = fakeDeps();
    const result = await completeAboutYou(filled({ birthMonth: '11', birthDay: '30', birthYear: '2008' }), deps);
    expect(result.status).toBe('done');
    expect(calls).toEqual(['ensureGuest', 'saveProfile', 'cacheProfile']);
    expect(events).toEqual([
      ['setup_done', { goal: 'lose', unit: 'imperial' }],
      ['activity_level_set', { level: 'light' }],
    ]);
  });

  it('keeps Continue enabled for under 18 so the block screen can show', () => {
    expect(canContinue(filled({ birthYear: '2010' }), TODAY)).toBe(true);
  });

  it('reports a failed connection without losing the answers', async () => {
    const { deps } = fakeDeps();
    deps.ensureGuest = async () => {
      throw new Error('offline');
    };
    expect(await completeAboutYou(filled(), deps)).toEqual({ status: 'failed' });
  });
});

describe('Setup: numbers for every goal and sex option', () => {
  const goals: Goal[] = ['lose', 'maintain', 'gain'];
  const sexes: Sex[] = ['female', 'male', 'prefer_not_to_say'];

  it('converts lb and ft/in to metric and produces the core numbers', () => {
    for (const goal of goals) {
      for (const sex of sexes) {
        const profile = profileFromDraft(filled({ goal, sex }), TODAY)!;
        expect(profile).toMatchObject({ weightKg: 69.9, heightCm: 165.1, birthDate: '1996-06-15', unitPreference: 'imperial' });
        const targets = computeTargets(profile, TODAY);
        expect(targets.mode).toBe(goal === 'gain' ? 'target' : 'max');
        expect(targets.calories).toBeGreaterThanOrEqual(sex === 'female' ? 1200 : 1500);
        expect(targets.proteinG).toBe(Math.round(69.9 * (goal === 'maintain' ? 1.2 : 1.6)));
      }
    }
  });

  it('enforces the safe floor from setup answers', () => {
    // 45 kg, 150 cm, 70 years, female, lose: below the floor before it applies.
    const profile = profileFromDraft(
      filled({ unit: 'metric', weight: '45', heightCm: '150', birthYear: '1956', birthMonth: '01', birthDay: '01' }),
      TODAY,
    )!;
    expect(computeTargets(profile, TODAY)).toMatchObject({ calories: 1200, floorApplied: true });
  });

  it('accepts metric input as typed', () => {
    const profile = profileFromDraft(filled({ unit: 'metric', weight: '70', heightCm: '165' }), TODAY)!;
    expect(profile).toMatchObject({ weightKg: 70, heightCm: 165, unitPreference: 'metric' });
  });
});

describe('Setup: pregnancy', () => {
  it('asks Female and Prefer not to say, and asks them to pick Maintain or Gain instead of Lose', () => {
    expect(needsGoalChange(filled({ pregnantOrBreastfeeding: true }))).toBe(true);
    expect(canContinue(filled({ pregnantOrBreastfeeding: true }), TODAY)).toBe(false);
    expect(canContinue(filled({ pregnantOrBreastfeeding: true, goal: 'maintain' }), TODAY)).toBe(true);
    expect(needsGoalChange(filled({ sex: 'prefer_not_to_say', pregnantOrBreastfeeding: true }))).toBe(true);
  });

  it('ignores the answer for Male', () => {
    expect(needsGoalChange(filled({ sex: 'male', pregnantOrBreastfeeding: true }))).toBe(false);
    expect(parseDraft(filled({ sex: 'male', pregnantOrBreastfeeding: true }), TODAY).pregnantOrBreastfeeding).toBe(false);
  });

  it('saves Maintain or Gain with the pregnancy flag', async () => {
    const { deps } = fakeDeps();
    const result = await completeAboutYou(filled({ pregnantOrBreastfeeding: true, goal: 'gain' }), deps);
    expect(result.status === 'done' && result.profile).toMatchObject({ goal: 'gain', pregnantOrBreastfeeding: true });
  });
});

describe('Setup: activity level', () => {
  it('starts at Some walking (the Stage 1 number) and saves the level picked', async () => {
    expect(emptyDraft.activity).toBe('light');
    const { deps, events } = fakeDeps();
    const result = await completeAboutYou(filled({ activity: 'very_active' }), deps);
    expect(result.status === 'done' && result.profile.activityLevel).toBe('very_active');
    expect(result.status === 'done' && result.targets.calories).toBe(
      computeTargets({ ...(result.status === 'done' ? result.profile : ({} as never)), activityLevel: 'very_active' }, TODAY).calories,
    );
    expect(events).toContainEqual(['activity_level_set', { level: 'very_active' }]);
  });

  it('is not tracked while pregnant or breastfeeding (the picker is hidden for them)', async () => {
    const { deps, events } = fakeDeps();
    await completeAboutYou(filled({ pregnantOrBreastfeeding: true, goal: 'maintain' }), deps);
    expect(events.map(([e]) => e)).toEqual(['setup_done']);
  });
});

describe('Setup: fields', () => {
  it('flags bad dates and out-of-range numbers', () => {
    expect(parseDraft(filled({ birthMonth: '02', birthDay: '30' }), TODAY).issues).toEqual(['birth']);
    expect(parseDraft(filled({ birthYear: '96' }), TODAY).issues).toEqual(['birth']);
    expect(parseDraft(filled({ weight: '20' }), TODAY).issues).toEqual(['weight']);
    expect(parseDraft(filled({ heightIn: '12' }), TODAY).issues).toEqual(['height']);
    expect(parseDraft(filled({ sex: null }), TODAY).issues).toEqual(['sex']);
  });

  it('converts what was typed when the unit toggle changes', () => {
    const metric = switchUnits(filled(), 'metric');
    expect(metric).toMatchObject({ unit: 'metric', weight: '70', heightCm: '165' });
    const back = switchUnits(metric, 'imperial');
    expect(back).toMatchObject({ unit: 'imperial', weight: '154', heightFt: '5', heightIn: '5' });
  });
});
