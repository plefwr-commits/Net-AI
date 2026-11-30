// What the Pace Dial shows for each position: the max (or target) and the
// planned change a day, and whether the safe floor or the 1% cap makes two or
// more paces land on the same number ("Your safe floor sets the pace here.").

import { computeTargets } from './nutrition.ts';
import { PACES } from './pace.ts';
import type { BodyProfile, LocalDate, Pace } from './types.ts';

export interface PaceOption {
  pace: Pace;
  calories: number;
  /** Planned calories a day away from Maintain, after the floor (0 or more). */
  dailyChangeKcal: number;
}

export function paceOptions(profile: BodyProfile, today: LocalDate): PaceOption[] {
  return PACES.map((pace) => {
    const t = computeTargets({ ...profile, pace }, today);
    return { pace, calories: t.calories, dailyChangeKcal: Math.abs(t.calories - t.maintainCalories) };
  });
}

/** Two or more paces give the same number. */
export function pacesFlattened(options: readonly PaceOption[]): boolean {
  return new Set(options.map((o) => o.calories)).size < options.length;
}
