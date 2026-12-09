// Stage 46: the GLP-1 companion. The daily shield, where you are in your shot
// week, the tummy check, small plates with big protein, what Coach is told,
// and the check that keeps dose advice out of Coach's replies.

import { cleanCoachContext, coachReplySpec, coachTopic } from '@core/coachChat.ts';
import {
  cleanGlp1,
  cleanTummyLog,
  DENSE_PROTEIN_SHARE,
  DOSE_ASK,
  DOSE_TALK,
  dayNote,
  daysSinceShot,
  GLP1_NAMES,
  nextShotDate,
  proteinShare,
  SHIELD_MEALS,
  shieldDaysIn,
  shieldFor,
  smallPlates,
  STRENGTH_A_WEEK,
  tummyKindIn,
  tummyWeek,
  withTummy,
} from '@core/glp1.ts';
import { waterTargetMl } from '@core/health.ts';
import { recipesFor } from '@core/recipes.ts';

// A Wednesday.
const TODAY = '2026-12-09';

const input = { proteinG: 0, proteinTargetG: 100, waterGlasses: 0, waterTarget: 8, fiberG: 0, fiberTargetG: 28, meals: 0 };

describe('the daily shield', () => {
  it('fills each part from 0 to 1 and is up only when all four are full', () => {
    expect(shieldFor(input)).toEqual({ parts: { protein: 0, water: 0, fiber: 0, meals: 0 }, done: [], full: false });
    const half = shieldFor({ ...input, proteinG: 50, waterGlasses: 4, fiberG: 14, meals: 1 });
    expect(half.parts.protein).toBeCloseTo(0.5);
    expect(half.parts.water).toBeCloseTo(0.5);
    expect(half.parts.fiber).toBeCloseTo(0.5);
    expect(half.parts.meals).toBeCloseTo(1 / 3);
    expect(half.full).toBe(false);
    const three = shieldFor({ ...input, proteinG: 120, waterGlasses: 8, fiberG: 30, meals: 2 });
    expect(three.done).toEqual(['protein', 'water', 'fiber']);
    expect(three.parts.protein).toBe(1);
    expect(three.full).toBe(false);
    const up = shieldFor({ ...input, proteinG: 100, waterGlasses: 9, fiberG: 28, meals: SHIELD_MEALS });
    expect(up.done).toEqual(['protein', 'water', 'fiber', 'meals']);
    expect(up.full).toBe(true);
  });

  it('counts three meals, never fewer, as the meals part (enough food, little and often)', () => {
    expect(SHIELD_MEALS).toBe(3);
    expect(shieldFor({ ...input, meals: 5 }).parts.meals).toBe(1);
    expect(shieldFor({ ...input, meals: 2 }).parts.meals).toBeLessThan(1);
  });

  it('never fills a part with no target yet', () => {
    expect(shieldFor({ ...input, proteinTargetG: 0, proteinG: 40 }).parts.protein).toBe(0);
  });

  it('shares the water starting point with the Health tab', () => {
    expect(waterTargetMl(70, 0)).toBe(2450);
    expect(waterTargetMl(70, 60)).toBe(2950);
  });
});

describe('where you are in your shot week', () => {
  it('counts days since the shot day (Monday 1 to Sunday 7)', () => {
    expect(daysSinceShot(TODAY, 3)).toBe(0);
    expect(daysSinceShot(TODAY, 1)).toBe(2);
    expect(daysSinceShot(TODAY, 4)).toBe(6);
  });

  it('says shot day, the day or two after, later in the week, or a daily routine', () => {
    expect(dayNote('weekly', 3, TODAY)).toBe('shot');
    expect(dayNote('weekly', 2, TODAY)).toBe('after');
    expect(dayNote('weekly', 1, TODAY)).toBe('after');
    expect(dayNote('weekly', 7, TODAY)).toBe('later');
    expect(dayNote('daily', null, TODAY)).toBe('daily');
    expect(dayNote('weekly', null, TODAY)).toBeNull();
    expect(dayNote(null, 3, TODAY)).toBeNull();
  });

  it('finds the next shot day, today included', () => {
    expect(nextShotDate(TODAY, 3)).toBe(TODAY);
    expect(nextShotDate(TODAY, 5)).toBe('2026-12-11');
    expect(nextShotDate(TODAY, 1)).toBe('2026-12-14');
  });
});

describe('the tummy check', () => {
  it('keeps one check a day, newest first, for 30 days, in a set order', () => {
    let logs = withTummy([], { date: '2026-12-07', kinds: ['nausea'] }, '2026-11-09');
    logs = withTummy(logs, { date: TODAY, kinds: ['constipation', 'nausea'] }, '2026-11-09');
    expect(logs).toEqual([
      { date: TODAY, kinds: ['nausea', 'constipation'] },
      { date: '2026-12-07', kinds: ['nausea'] },
    ]);
    logs = withTummy(logs, { date: TODAY, kinds: [] }, '2026-12-08');
    expect(logs).toEqual([{ date: TODAY, kinds: [] }]);
  });

  it('cleans what was stored', () => {
    expect(cleanTummyLog({ date: TODAY, kinds: ['heartburn', 'nope', 'nausea'] })).toEqual({ date: TODAY, kinds: ['nausea', 'heartburn'] });
    expect(cleanTummyLog({ date: 'today', kinds: [] })).toBeNull();
    expect(cleanTummyLog({ date: TODAY })).toBeNull();
    expect(cleanTummyLog('x')).toBeNull();
  });

  it('sums a week: all-good checks and what came up most', () => {
    const logs = [
      { date: TODAY, kinds: [] },
      { date: '2026-12-08', kinds: ['nausea' as const] },
      { date: '2026-12-06', kinds: ['nausea' as const, 'full_fast' as const] },
      { date: '2026-11-20', kinds: ['heartburn' as const] },
    ];
    expect(tummyWeek(logs, '2026-12-03', TODAY)).toEqual({
      checked: 3,
      good: 1,
      kinds: [
        { kind: 'nausea', days: 2 },
        { kind: 'full_fast', days: 1 },
      ],
    });
  });

  it('spots a tummy feeling in a question to Coach', () => {
    expect(tummyKindIn('I feel so queasy today')).toBe('nausea');
    expect(tummyKindIn('Bad heartburn after dinner')).toBe('heartburn');
    expect(tummyKindIn('I’m really backed up')).toBe('constipation');
    expect(tummyKindIn('I get full so fast')).toBe('full_fast');
    expect(tummyKindIn('I have no appetite')).toBe('low_appetite');
    expect(tummyKindIn('What is for dinner?')).toBeNull();
  });
});

describe('small plate, big protein', () => {
  it("works out a dish's share of energy from protein", () => {
    expect(proteinShare({ proteinG: 30, calories: 300 })).toBeCloseTo(0.4);
    expect(proteinShare({ proteinG: 30, calories: 0 })).toBe(0);
  });

  it('picks the most protein-dense dishes for each meal, for every eating style (the densest lead when none reach the bar)', () => {
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      for (const diet of ['any', 'vegetarian', 'vegan'] as const) {
        const plates = smallPlates(meal, { diet, avoid: [], focus: null });
        expect(plates.length).toBeGreaterThan(0);
        expect(proteinShare(plates[0])).toBeGreaterThan(0.2);
        expect(plates.length).toBeLessThanOrEqual(3);
        const anyDense = recipesFor(meal, { diet, avoid: [], focus: null }).some((r) => proteinShare(r) >= DENSE_PROTEIN_SHARE);
        for (const p of plates) {
          expect(p.meal).toBe(meal);
          if (anyDense) expect(proteinShare(p)).toBeGreaterThanOrEqual(DENSE_PROTEIN_SHARE);
        }
        const shares = plates.map(proteinShare);
        expect([...shares].sort((a, b) => b - a)).toEqual(shares);
      }
    }
  });

  it('keeps out foods they avoid', () => {
    const plates = smallPlates('breakfast', { diet: 'any', avoid: ['eggs'], focus: null }, 10);
    expect(plates.every((p) => !p.contains.includes('eggs'))).toBe(true);
  });
});

describe('the week of shields and strength', () => {
  it('keeps the shield days in a stretch', () => {
    expect(shieldDaysIn(['2026-12-09', '2026-12-05', '2026-11-30'], '2026-12-03', TODAY)).toEqual(['2026-12-09', '2026-12-05']);
  });

  it('asks for two strength sessions a week', () => {
    expect(STRENGTH_A_WEEK).toBe(2);
  });
});

describe('Coach and the GLP-1 companion', () => {
  it('is told how it is taken, where in the week and the tummy, never more', () => {
    expect(cleanGlp1({ form: 'weekly', dayAfterShot: 2, tummy: ['nausea', 'x'], dose: '0.5 mg' })).toEqual({ form: 'weekly', dayAfterShot: 2, tummy: ['nausea'] });
    expect(cleanGlp1({ form: 'daily', dayAfterShot: 3 })).toEqual({ form: 'daily', dayAfterShot: null, tummy: [] });
    expect(cleanGlp1({ form: 'weekly', dayAfterShot: 9 })).toEqual({ form: 'weekly', dayAfterShot: null, tummy: [] });
    expect(cleanGlp1({ form: 'monthly' })).toBeNull();
    expect(cleanGlp1(null)).toBeNull();
    expect(cleanCoachContext({ glp1: { form: 'daily' } }, TODAY).glp1).toEqual({ form: 'daily', dayAfterShot: null, tummy: [] });
    expect(cleanCoachContext({}, TODAY).glp1).toBeNull();
  });

  it('sends medicine names and dose questions to the medical topic', () => {
    expect(coachTopic('Should I up my Ozempic?')).toBe('medical');
    expect(coachTopic('what can I eat on mounjaro')).toBe('medical');
    expect(coachTopic('Is my dose too high?')).toBe('medical');
    expect(coachTopic('What should I eat on shot day?')).toBe('meal');
    expect(GLP1_NAMES.test('my GLP-1 shot')).toBe(true);
    expect(DOSE_ASK.test('I missed my shot yesterday')).toBe(true);
    expect(DOSE_ASK.test('what should I eat today')).toBe(false);
  });

  it('spots dose advice in a reply', () => {
    for (const bad of ['Try 0.25 mg for a week.', 'You could lower your dose for now.', 'Maybe skip the shot this week.', 'Move your injection to Friday.', 'Take 2.5mg', 'Stop the medication if it gets bad.']) {
      expect(DOSE_TALK.test(bad)).toBe(true);
    }
    for (const fine of ['Dose questions are for your prescriber.', 'Greek yogurt has 20g of protein.', 'Small meals, protein first.', 'Shot day is a good day for soup.']) {
      expect(DOSE_TALK.test(fine)).toBe(false);
    }
  });

  it("rejects a reply with dose advice only while the companion is on", () => {
    const reply = { reply: 'You could lower your dose a little.', actions: [], suggestions: [], dish: [], remember: [] };
    expect(coachReplySpec({ glp1: true }).check?.(reply)).toBe('gives dose advice');
    expect(coachReplySpec().check?.(reply)).toBeNull();
    expect(coachReplySpec({ glp1: true }).check?.({ ...reply, reply: 'Dose questions are for your prescriber. Try a protein shake.' })).toBeNull();
  });
});
