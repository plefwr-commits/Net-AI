// What this phone shares with its crew (Stage 30), from Home's data.

import { crewStatusFor, type CrewStatus } from '@core/crews.ts';
import type { HomeState } from '@core/homeState.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import { allXp, levelFor } from '@core/levels.ts';
import type { LocalDate } from '@core/types.ts';

import { seasonNow } from '@/seasons/seasonState.ts';

export function myCrewStatus(today: LocalDate, merged: MergedHome, state: HomeState, timeZone: string): CrewStatus {
  return crewStatusFor({
    today,
    days: merged.days,
    workoutDays: merged.workoutDays,
    proteinTargetG: state.targets.proteinG,
    streak: state.streak.current,
    level: levelFor(allXp(merged)).level,
    seasonTier: seasonNow(today, merged, state, timeZone).tier.tier,
  });
}
