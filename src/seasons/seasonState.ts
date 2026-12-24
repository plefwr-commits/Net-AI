// Seasons on the phone (Stage 28): the season and its points from Home's data,
// and each trophy celebrated once (every 4 of its 12 steps wins one). The highest
// step seen this season
// is kept on the device per user, so a cold start never celebrates an old
// tier again (the first look ever is recorded quietly instead). A new season
// starts from tier 0, so its first tier is celebrated.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { HomeState } from '@core/homeState.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import { pastSeasons, type PastSeason, type Season, seasonOf, type SeasonPoints, seasonPoints, type TierProgress, tierFor, trophyFor, type TrophyRank } from '@core/seasons.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { createStore } from '@/state/store.ts';

const KEY = 'net-ai/season-seen/v1';

export interface SeasonNow {
  season: Season;
  points: SeasonPoints;
  tier: TierProgress;
}

const inputOf = (merged: MergedHome, state: HomeState, timeZone: string) => ({
  days: merged.days,
  workoutDays: merged.workoutDays,
  meals: [...merged.meals.values()],
  timeZone,
  proteinTargetG: state.targets.proteinG,
});

export function seasonNow(today: LocalDate, merged: MergedHome, state: HomeState, timeZone: string): SeasonNow {
  const season = seasonOf(today);
  const points = seasonPoints(season, today, inputOf(merged, state, timeZone));
  return { season, points, tier: tierFor(points.total) };
}

export function seasonHistory(today: LocalDate, merged: MergedHome, state: HomeState, timeZone: string): PastSeason[] {
  return pastSeasons(today, inputOf(merged, state, timeZone));
}

/** A trophy waiting to be celebrated. */
export const trophyStore = createStore<{ season: number; trophy: TrophyRank } | null>(null);

let seen: { userId: string; season: number; tier: number } | null = null;

async function stored(userId: string): Promise<{ season: number; tier: number } | null> {
  if (seen?.userId === userId) return { season: seen.season, tier: seen.tier };
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (v && typeof v === 'object' && typeof (v as { season?: unknown }).season === 'number' && typeof (v as { tier?: unknown }).tier === 'number') {
      return { season: (v as { season: number }).season, tier: (v as { tier: number }).tier };
    }
  } catch {
    // start over
  }
  return null;
}

async function store(userId: string, season: number, tier: number): Promise<void> {
  seen = { userId, season, tier };
  await AsyncStorage.setItem(`${KEY}/${userId}`, JSON.stringify({ season, tier })).catch(() => {});
}

/** Called with the step from Home's real data. Celebrates each new trophy once. */
export async function noteSeasonTier(userId: string | null, season: number, tier: number): Promise<void> {
  if (!userId) return;
  const before = await stored(userId);
  if (before === null) {
    await store(userId, season, tier);
    return;
  }
  const from = before.season === season ? before.tier : before.season < season ? 0 : tier;
  if (tier <= from) {
    if (before.season !== season) await store(userId, season, tier);
    return;
  }
  await store(userId, season, tier);
  const trophy = trophyFor(tier);
  if (trophy && trophy !== trophyFor(from)) trophyStore.set({ season, trophy });
  track('season_tier_reached', { season, tier });
}

export async function clearSeasonState(userId: string | null, options: { erase: boolean }): Promise<void> {
  seen = null;
  trophyStore.set(null);
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}

/** Forget the in-memory copy (tests, and a new sign-in). */
export function resetSeasonState(): void {
  seen = null;
  trophyStore.set(null);
}
