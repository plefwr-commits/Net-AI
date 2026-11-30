// Target weight for the Pace Dial: its limits, when it's reached, and keeping a
// saved plan consistent (the profiles table rejects a target that doesn't fit).
//
// Lose: below the current weight, and a BMI of 18.5 or more for their height.
// Gain: above the current weight, and a BMI of 30 or less.
// Weights are stored to 0.1 kg, so the limits are worked out at that step.

import { DEFAULT_PACE, paceApplies } from './pace.ts';
import type { BodyProfile, Goal, Pace, UnitPreference } from './types.ts';
import { lbToKg } from './units.ts';

export const MIN_TARGET_BMI = 18.5;
export const MAX_TARGET_BMI = 30;

const STEP = 0.1;
const EPSILON = 1e-9;
const ceilTenth = (n: number) => Math.ceil(n * 10 - EPSILON) / 10;
const floorTenth = (n: number) => Math.floor(n * 10 + EPSILON) / 10;
const tenth = (n: number) => Math.round(n * 10) / 10;

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** Inclusive limits in kg (0.1 kg steps), or null when no target fits (the dial is not offered). */
export function targetRangeKg(goal: Goal, weightKg: number, heightCm: number): { minKg: number; maxKg: number } | null {
  const m2 = (heightCm / 100) ** 2;
  let range: { minKg: number; maxKg: number };
  if (goal === 'lose') range = { minKg: ceilTenth(MIN_TARGET_BMI * m2), maxKg: tenth(weightKg - STEP) };
  else if (goal === 'gain') range = { minKg: tenth(weightKg + STEP), maxKg: floorTenth(MAX_TARGET_BMI * m2) };
  else return null;
  return range.minKg <= range.maxKg ? range : null;
}

export function targetInRange(goal: Goal, weightKg: number, heightCm: number, targetKg: number): boolean {
  const range = targetRangeKg(goal, weightKg, heightCm);
  const t = tenth(targetKg);
  return range !== null && t >= range.minKg - EPSILON && t <= range.maxKg + EPSILON;
}

/** The limits as typed in the user's units: whole pounds, or kg to 0.1. Every value inside converts back into range. */
export function targetRangeInUnits(
  goal: Goal,
  weightKg: number,
  heightCm: number,
  unit: UnitPreference,
): { min: number; max: number } | null {
  const range = targetRangeKg(goal, weightKg, heightCm);
  if (!range) return null;
  if (unit === 'metric') return { min: range.minKg, max: range.maxKg };
  const fits = (lb: number) => targetInRange(goal, weightKg, heightCm, lbToKg(lb));
  let min = Math.floor(range.minKg / 0.45359237);
  while (!fits(min) && min < range.maxKg / 0.45359237 + 2) min += 1;
  let max = Math.ceil(range.maxKg / 0.45359237);
  while (!fits(max) && max > min) max -= 1;
  return fits(min) && fits(max) ? { min, max } : null;
}

/** Lose: at or below the target. Gain: at or above it. */
export function targetReached(goal: Goal, weightKg: number, targetKg: number): boolean {
  if (goal === 'lose') return weightKg <= targetKg + EPSILON;
  if (goal === 'gain') return weightKg >= targetKg - EPSILON;
  return false;
}

export interface PlanFields extends BodyProfile {
  targetWeightKg: number | null;
  pace: Pace;
}

export type PlanChange = 'target_reached' | 'target_cleared' | null;

/**
 * Makes a plan about to be saved consistent:
 * - hidden users (Maintain, pregnant or breastfeeding) have no target, and pace
 *   goes back to Steady;
 * - switching between Lose and Gain clears the target;
 * - a new weight that reaches the target switches to Maintain and clears it;
 * - a target that no longer fits (a new height, say) is cleared.
 */
export function reconcilePlan<T extends PlanFields>(next: T, previous: Pick<PlanFields, 'goal'>): { plan: T; change: PlanChange } {
  if (!paceApplies(next)) {
    const cleared = next.targetWeightKg !== null;
    return { plan: { ...next, targetWeightKg: null, pace: next.pregnantOrBreastfeeding ? DEFAULT_PACE : next.pace }, change: cleared ? 'target_cleared' : null };
  }
  if (next.targetWeightKg === null) return { plan: next, change: null };
  if (next.goal !== previous.goal && previous.goal !== 'maintain') {
    return { plan: { ...next, targetWeightKg: null }, change: 'target_cleared' };
  }
  if (targetReached(next.goal, next.weightKg, next.targetWeightKg)) {
    return { plan: { ...next, goal: 'maintain', targetWeightKg: null, pace: DEFAULT_PACE }, change: 'target_reached' };
  }
  if (!targetInRange(next.goal, next.weightKg, next.heightCm, next.targetWeightKg)) {
    return { plan: { ...next, targetWeightKg: null }, change: 'target_cleared' };
  }
  return { plan: next, change: null };
}
