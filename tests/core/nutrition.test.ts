import {
  ACTIVITY_FACTOR,
  CALORIE_ROUNDING,
  computeTargets,
  mifflinStJeorBmr,
  SAFE_FLOOR_KCAL,
} from '@core/nutrition.ts';
import { ACTIVITY_FACTORS, activityApplies } from '@core/activity.ts';
import type { BodyProfile } from '@core/types.ts';

const TODAY = '2026-11-30';

// 30 years old on TODAY, 70 kg, 165 cm.
const body = (over: Partial<BodyProfile> = {}): BodyProfile => ({
  goal: 'lose',
  sex: 'female',
  birthDate: '1996-06-15',
  heightCm: 165,
  weightKg: 70,
  pregnantOrBreastfeeding: false,
  ...over,
});

describe('Mifflin-St Jeor BMR', () => {
  it('uses the female and male formulas, and their average for Prefer not to say', () => {
    const input = { weightKg: 70, heightCm: 165, ageYears: 30 };
    expect(mifflinStJeorBmr({ ...input, sex: 'female' })).toBeCloseTo(1420.25);
    expect(mifflinStJeorBmr({ ...input, sex: 'male' })).toBeCloseTo(1586.25);
    expect(mifflinStJeorBmr({ ...input, sex: 'prefer_not_to_say' })).toBeCloseTo((1420.25 + 1586.25) / 2);
  });

  it('keeps the activity factor as one named constant', () => {
    expect(ACTIVITY_FACTOR).toBe(1.4);
    expect(CALORIE_ROUNDING).toBe(10);
  });
});

describe('daily max (Lose and Maintain)', () => {
  it('Lose = BMR x 1.4 minus 400, for all three sex options', () => {
    // female: 1420.25 * 1.4 - 400 = 1588.35 -> 1590
    expect(computeTargets(body({ sex: 'female' }), TODAY)).toMatchObject({ mode: 'max', calories: 1590, floorApplied: false });
    // male: 1586.25 * 1.4 - 400 = 1820.75 -> 1820
    expect(computeTargets(body({ sex: 'male' }), TODAY)).toMatchObject({ mode: 'max', calories: 1820 });
    // prefer not to say: 1503.25 * 1.4 - 400 = 1704.55 -> 1700
    expect(computeTargets(body({ sex: 'prefer_not_to_say' }), TODAY)).toMatchObject({ mode: 'max', calories: 1700 });
  });

  it('Maintain = BMR x 1.4', () => {
    expect(computeTargets(body({ goal: 'maintain', sex: 'female' }), TODAY).calories).toBe(1990);
    expect(computeTargets(body({ goal: 'maintain', sex: 'male' }), TODAY).calories).toBe(2220);
    expect(computeTargets(body({ goal: 'maintain', sex: 'prefer_not_to_say' }), TODAY).calories).toBe(2100);
  });

  it('uses age on the given day', () => {
    const before = computeTargets(body({ birthDate: '1996-12-01' }), TODAY); // still 29
    const after = computeTargets(body({ birthDate: '1996-11-30' }), TODAY); // 30 today
    expect(before.bmr - after.bmr).toBeCloseTo(5);
  });
});

describe('activity level (Stage 3)', () => {
  it('scales Maintain by the level: 1.2, 1.4 (Some walking, the default), 1.6, 1.8', () => {
    const maintain = (activityLevel?: BodyProfile['activityLevel']) =>
      computeTargets(body({ goal: 'maintain', activityLevel }), TODAY).calories;
    // female BMR 1420.25
    expect(maintain('sitting')).toBe(1700); // 1704.3
    expect(maintain('light')).toBe(1990); // 1988.35
    expect(maintain(undefined)).toBe(1990); // missing: Some walking, so old profiles keep their numbers
    expect(maintain('active')).toBe(2270); // 2272.4
    expect(maintain('very_active')).toBe(2560); // 2556.45
    expect(ACTIVITY_FACTORS).toEqual({ sitting: 1.2, light: 1.4, active: 1.6, very_active: 1.8 });
  });

  it('keeps 1.4 while pregnant or breastfeeding, whatever level is stored', () => {
    const p = body({ goal: 'maintain', pregnantOrBreastfeeding: true });
    expect(computeTargets({ ...p, activityLevel: 'sitting' }, TODAY).calories).toBe(1990);
    expect(computeTargets({ ...p, activityLevel: 'very_active' }, TODAY).calories).toBe(1990);
    expect(activityApplies(p)).toBe(false);
  });

  it('still applies the safe floor after the factor', () => {
    const small = body({ weightKg: 45, heightCm: 150, birthDate: '1960-01-01', activityLevel: 'sitting' });
    expect(computeTargets(small, TODAY)).toMatchObject({ calories: 1200, floorApplied: true });
  });
});

describe('safe floor', () => {
  it('never goes below 1,200 for Female', () => {
    // 45 kg, 150 cm, 70 years: 876.5 * 1.4 - 400 = 827 -> floor
    const t = computeTargets(body({ sex: 'female', weightKg: 45, heightCm: 150, birthDate: '1956-01-01' }), TODAY);
    expect(t.calories).toBe(SAFE_FLOOR_KCAL.female);
    expect(t.calories).toBe(1200);
    expect(t.floorApplied).toBe(true);
  });

  it('never goes below 1,500 for Male', () => {
    // 50 kg, 160 cm, 70 years: 1155 * 1.4 - 400 = 1217 -> floor
    const t = computeTargets(body({ sex: 'male', weightKg: 50, heightCm: 160, birthDate: '1956-01-01' }), TODAY);
    expect(t.calories).toBe(1500);
    expect(t.floorApplied).toBe(true);
  });

  it('uses the higher floor (1,500) for Prefer not to say', () => {
    // 1072 * 1.4 - 400 = 1100.8 -> above the female floor would not matter: 1,500 applies
    const t = computeTargets(body({ sex: 'prefer_not_to_say', weightKg: 50, heightCm: 160, birthDate: '1956-01-01' }), TODAY);
    expect(t.calories).toBe(1500);
    expect(SAFE_FLOOR_KCAL.prefer_not_to_say).toBe(1500);
  });

  it('applies to Maintain and Gain too', () => {
    // 35 kg, 140 cm, 100 years: 564 * 1.4 + 300 = 1089.6 -> floor
    const tiny = body({ sex: 'female', weightKg: 35, heightCm: 140, birthDate: '1926-01-01' });
    expect(computeTargets({ ...tiny, goal: 'gain' }, TODAY)).toMatchObject({ calories: 1200, floorApplied: true });
    expect(computeTargets({ ...tiny, goal: 'maintain' }, TODAY)).toMatchObject({ calories: 1200, floorApplied: true });
  });

  it('leaves numbers above the floor alone', () => {
    expect(computeTargets(body(), TODAY).floorApplied).toBe(false);
  });
});

describe('Gain target and protein target', () => {
  it('Gain = BMR x 1.4 plus 300, as a target to reach', () => {
    expect(computeTargets(body({ goal: 'gain', sex: 'female' }), TODAY)).toMatchObject({ mode: 'target', calories: 2290 });
    expect(computeTargets(body({ goal: 'gain', sex: 'male' }), TODAY)).toMatchObject({ mode: 'target', calories: 2520 });
    expect(computeTargets(body({ goal: 'gain', sex: 'prefer_not_to_say' }), TODAY)).toMatchObject({ mode: 'target', calories: 2400 });
  });

  it('protein is 1.6 g/kg for Lose and Gain, 1.2 g/kg for Maintain', () => {
    expect(computeTargets(body({ goal: 'lose' }), TODAY).proteinG).toBe(112);
    expect(computeTargets(body({ goal: 'gain' }), TODAY).proteinG).toBe(112);
    expect(computeTargets(body({ goal: 'maintain' }), TODAY).proteinG).toBe(84);
    expect(computeTargets(body({ goal: 'maintain', weightKg: 81.3 }), TODAY).proteinG).toBe(98);
  });

  it('refuses Lose while pregnant or breastfeeding', () => {
    expect(() => computeTargets(body({ goal: 'lose', pregnantOrBreastfeeding: true }), TODAY)).toThrow();
    expect(computeTargets(body({ goal: 'maintain', pregnantOrBreastfeeding: true }), TODAY).calories).toBe(1990);
  });
});
