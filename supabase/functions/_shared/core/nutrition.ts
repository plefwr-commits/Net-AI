// The daily calorie max (Lose, Maintain) or target (Gain), and the protein target.

import { ageOn, isGoalAvailable } from './eligibility.ts';
import type { BodyProfile, Goal, LocalDate, Sex } from './types.ts';

/**
 * Fixed for Stage 1. An activity level picker replaces this later; keep every
 * use going through this one constant.
 */
export const ACTIVITY_FACTOR = 1.4;

export const GOAL_ADJUSTMENT_KCAL: Record<Goal, number> = {
  lose: -400,
  maintain: 0,
  gain: 300,
};

/** The max (or target) never goes below this. */
export const SAFE_FLOOR_KCAL: Record<Sex, number> = {
  female: 1200,
  male: 1500,
  prefer_not_to_say: 1500,
};

export const PROTEIN_G_PER_KG: Record<Goal, number> = {
  lose: 1.6,
  maintain: 1.2,
  gain: 1.6,
};

/** Calorie numbers are estimates, shown to the nearest 10. */
export const CALORIE_ROUNDING = 10;

const MIFFLIN_SEX_CONSTANT = { male: 5, female: -161 } as const;

/** Mifflin-St Jeor. Prefer not to say averages the female and male formulas. */
export function mifflinStJeorBmr(input: { sex: Sex; weightKg: number; heightCm: number; ageYears: number }): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.ageYears;
  switch (input.sex) {
    case 'female':
      return base + MIFFLIN_SEX_CONSTANT.female;
    case 'male':
      return base + MIFFLIN_SEX_CONSTANT.male;
    case 'prefer_not_to_say':
      return base + (MIFFLIN_SEX_CONSTANT.female + MIFFLIN_SEX_CONSTANT.male) / 2;
  }
}

export function safeFloorKcal(sex: Sex): number {
  return SAFE_FLOOR_KCAL[sex];
}

function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step;
}

export interface Targets {
  /** 'max' for Lose and Maintain (a ceiling), 'target' for Gain (a number to reach). */
  mode: 'max' | 'target';
  calories: number;
  proteinG: number;
  /** True when the safe floor raised the number. */
  floorApplied: boolean;
  bmr: number;
}

export function caloriesMode(goal: Goal): Targets['mode'] {
  return goal === 'gain' ? 'target' : 'max';
}

export function computeTargets(profile: BodyProfile, today: LocalDate): Targets {
  if (!isGoalAvailable(profile.goal, profile.pregnantOrBreastfeeding)) {
    throw new Error('Lose is not available while pregnant or breastfeeding');
  }
  const bmr = mifflinStJeorBmr({
    sex: profile.sex,
    weightKg: profile.weightKg,
    heightCm: profile.heightCm,
    ageYears: ageOn(profile.birthDate, today),
  });
  const beforeFloor = roundTo(bmr * ACTIVITY_FACTOR + GOAL_ADJUSTMENT_KCAL[profile.goal], CALORIE_ROUNDING);
  const floor = safeFloorKcal(profile.sex);
  return {
    mode: caloriesMode(profile.goal),
    calories: Math.max(beforeFloor, floor),
    proteinG: Math.round(profile.weightKg * PROTEIN_G_PER_KG[profile.goal]),
    floorApplied: beforeFloor < floor,
    bmr,
  };
}
