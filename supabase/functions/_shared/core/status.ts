// What the orb, the calorie line and the protein ring show.
//
// Lose / Maintain: the number is a daily MAX. Going over is a neutral fact:
// the orb is full and stays mint. There is no warning state to render.
// Gain: the number is a TARGET to reach; Gain never gets "under" or "over".

import type { Targets } from './nutrition.ts';

export type CalorieState =
  | { kind: 'under'; kcal: number }
  | { kind: 'at_max' }
  | { kind: 'over'; kcal: number }
  | { kind: 'to_target'; kcal: number }
  | { kind: 'target_reached' };

export function calorieState(mode: Targets['mode'], limitKcal: number, eatenKcal: number): CalorieState {
  const diff = Math.round(limitKcal - eatenKcal);
  if (mode === 'target') {
    return diff > 0 ? { kind: 'to_target', kcal: diff } : { kind: 'target_reached' };
  }
  if (diff > 0) return { kind: 'under', kcal: diff };
  if (diff === 0) return { kind: 'at_max' };
  return { kind: 'over', kcal: -diff };
}

/** The only tone the orb has. Over the max it is full, and still mint. */
export type OrbTone = 'mint';

export interface OrbState {
  /** 0..1 */
  fill: number;
  tone: OrbTone;
}

export function orbState(limitKcal: number, eatenKcal: number): OrbState {
  const fill = limitKcal > 0 ? Math.min(Math.max(eatenKcal / limitKcal, 0), 1) : 0;
  return { fill, tone: 'mint' };
}

export type ProteinState = { kind: 'to_go'; grams: number } | { kind: 'hit' };

export function proteinState(targetG: number, eatenG: number): ProteinState {
  if (eatenG >= targetG) return { kind: 'hit' };
  return { kind: 'to_go', grams: Math.max(1, Math.ceil(targetG - eatenG)) };
}

export function proteinRingFill(targetG: number, eatenG: number): number {
  return targetG > 0 ? Math.min(Math.max(eatenG / targetG, 0), 1) : 0;
}

/** "At your max" for What fits next: at or over the max (never for Gain). */
export function isAtOrOverMax(mode: Targets['mode'], limitKcal: number, eatenKcal: number): boolean {
  return mode === 'max' && eatenKcal >= limitKcal;
}
