import {
  ageOn,
  availableGoals,
  checkAge,
  isGoalAvailable,
  pregnancyQuestionApplies,
  validateProfile,
  withSex,
} from '@core/eligibility.ts';
import type { BodyProfile } from '@core/types.ts';

const TODAY = '2026-11-30';

describe('age block', () => {
  it('blocks 17 (turns 18 tomorrow)', () => {
    expect(ageOn('2008-12-01', TODAY)).toBe(17);
    expect(checkAge('2008-12-01', TODAY)).toEqual({ ok: false, reason: 'under_18' });
  });

  it('allows 18 (18th birthday today)', () => {
    expect(checkAge('2008-11-30', TODAY)).toEqual({ ok: true, age: 18 });
  });

  it('counts a Feb 29 birthday from Mar 1 in non-leap years', () => {
    expect(checkAge('2008-02-29', '2026-02-28')).toEqual({ ok: false, reason: 'under_18' });
    expect(checkAge('2008-02-29', '2026-03-01')).toEqual({ ok: true, age: 18 });
  });

  it('rejects impossible birth dates', () => {
    expect(checkAge('2027-01-01', TODAY)).toEqual({ ok: false, reason: 'invalid_birth_date' });
    expect(checkAge('1990-02-30', TODAY)).toEqual({ ok: false, reason: 'invalid_birth_date' });
    expect(checkAge('1890-01-01', TODAY)).toEqual({ ok: false, reason: 'invalid_birth_date' });
  });
});

describe('pregnant or breastfeeding', () => {
  it('makes Lose unavailable', () => {
    expect(availableGoals(true)).toEqual(['maintain', 'gain']);
    expect(isGoalAvailable('lose', true)).toBe(false);
    expect(isGoalAvailable('maintain', true)).toBe(true);
    expect(isGoalAvailable('gain', true)).toBe(true);
    expect(availableGoals(false)).toEqual(['lose', 'maintain', 'gain']);
  });

  it('is only asked of Female and Prefer not to say', () => {
    expect(pregnancyQuestionApplies('female')).toBe(true);
    expect(pregnancyQuestionApplies('prefer_not_to_say')).toBe(true);
    expect(pregnancyQuestionApplies('male')).toBe(false);
  });

  it('is cleared when sex changes to Male', () => {
    expect(withSex({ sex: 'female', pregnantOrBreastfeeding: true }, 'male')).toEqual({ sex: 'male', pregnantOrBreastfeeding: false });
    expect(withSex({ sex: 'female', pregnantOrBreastfeeding: true }, 'prefer_not_to_say').pregnantOrBreastfeeding).toBe(true);
  });
});

describe('validateProfile (setup and every Settings save)', () => {
  const good: BodyProfile = {
    goal: 'lose',
    sex: 'female',
    birthDate: '1990-05-05',
    heightCm: 165,
    weightKg: 70,
    pregnantOrBreastfeeding: false,
  };

  it('passes a valid profile', () => {
    expect(validateProfile(good, TODAY)).toEqual([]);
  });

  it('catches the age and pregnancy rules', () => {
    expect(validateProfile({ ...good, birthDate: '2009-01-01' }, TODAY)).toContain('under_18');
    expect(validateProfile({ ...good, pregnantOrBreastfeeding: true }, TODAY)).toEqual(['lose_unavailable_pregnant']);
    expect(validateProfile({ ...good, goal: 'gain', pregnantOrBreastfeeding: true }, TODAY)).toEqual([]);
    expect(validateProfile({ ...good, sex: 'male', goal: 'gain', pregnantOrBreastfeeding: true }, TODAY)).toEqual([
      'pregnancy_not_applicable',
    ]);
  });

  it('catches impossible body numbers', () => {
    expect(validateProfile({ ...good, weightKg: 12 }, TODAY)).toEqual(['weight_out_of_range']);
    expect(validateProfile({ ...good, heightCm: 400 }, TODAY)).toEqual(['height_out_of_range']);
    expect(validateProfile({ ...good, heightCm: Number.NaN }, TODAY)).toEqual(['height_out_of_range']);
  });
});
