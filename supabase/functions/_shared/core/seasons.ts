// Seasons (Stage 28): every four weeks a new season with a theme, the same for
// everyone. Season points come from the same things as XP (showing up, meals,
// protein, flips, Power Ups), plus a bonus for the season's theme (protein days
// in Protein Power, Power Ups in Move Mode...). Twelve tiers to climb, a
// sticker at each, and a trophy kept forever at tiers 4, 8 and 12. Nothing
// rewards eating less: points only ever come from doing things.

import { addDays, daysBetween } from './days.ts';
import { dayXp } from './levels.ts';
import { POWER_XP } from './moves.ts';
import type { MealRecord } from './meals.ts';
import { toAppDay } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';
import type { WorkoutDay } from './workouts.ts';

/** Season 1 starts on this Monday. */
export const SEASON_EPOCH: LocalDate = '2026-01-05';
export const SEASON_DAYS = 28;

export const SEASON_THEMES = ['protein', 'move', 'chef', 'flip', 'early', 'streak'] as const;
export type SeasonTheme = (typeof SEASON_THEMES)[number];

/** The theme's bonus, in season points. */
export const THEME_BONUS = {
  /** Each day the protein target is hit. */
  protein: 30,
  /** Each Power Up, up to two a day. */
  move: 25,
  /** Each meal cooked from a recipe (Cook this, meal ideas, the cookbook), up to two a day. */
  chef: 25,
  /** Each craving flipped. */
  flip: 25,
  /** Each day the first meal is logged before 9am. */
  early: 25,
  /** Each logged day that follows a logged day. */
  streak: 20,
} as const satisfies Record<SeasonTheme, number>;
export const EARLY_BEFORE_MINUTES = 9 * 60;

export const TIER_COUNT = 12;
/** Each tier asks for this many more points (12 tiers: 1,800 for the top). */
export const POINTS_PER_TIER = 150;
/** Tiers that win a trophy, kept forever. */
export const TROPHY_TIERS = [4, 8, 12] as const;
export type TrophyRank = 'bronze' | 'silver' | 'gold';

export interface Season {
  number: number;
  start: LocalDate;
  end: LocalDate;
  theme: SeasonTheme;
}

export function seasonNumberOf(date: LocalDate): number {
  return Math.floor(daysBetween(SEASON_EPOCH, date) / SEASON_DAYS) + 1;
}

export function seasonByNumber(number: number): Season {
  const start = addDays(SEASON_EPOCH, (number - 1) * SEASON_DAYS);
  const i = (((number - 1) % SEASON_THEMES.length) + SEASON_THEMES.length) % SEASON_THEMES.length;
  return { number, start, end: addDays(start, SEASON_DAYS - 1), theme: SEASON_THEMES[i] };
}

export function seasonOf(date: LocalDate): Season {
  return seasonByNumber(seasonNumberOf(date));
}

/** Days still to go after today (0 on the last day). */
export function daysToGo(season: Season, today: LocalDate): number {
  return Math.max(0, daysBetween(today, season.end));
}

export interface SeasonInput {
  days: readonly Pick<DayTotals, 'date' | 'mealCount' | 'proteinG' | 'swapsMade' | 'firstLogMinutes'>[];
  workoutDays: readonly Pick<WorkoutDay, 'date' | 'count'>[];
  /** Recent meals (for the Chef theme's recipe meals). */
  meals: Iterable<Pick<MealRecord, 'source' | 'loggedAt'>>;
  timeZone: string;
  proteinTargetG: number;
}

export interface SeasonPoints {
  total: number;
  /** From the everyday XP. */
  base: number;
  /** From the season's theme. */
  bonus: number;
  /** How many times the theme's bonus was earned (days, Power Ups, meals or flips). */
  bonusCount: number;
}

export function seasonPoints(season: Season, today: LocalDate, input: SeasonInput): SeasonPoints {
  const last = today < season.end ? today : season.end;
  const inSeason = (d: LocalDate) => d >= season.start && d <= last;
  const days = input.days.filter((d) => inSeason(d.date));
  const workouts = input.workoutDays.filter((w) => inSeason(w.date));
  const base = days.reduce((n, d) => n + dayXp(d), 0) + workouts.reduce((n, w) => n + POWER_XP.perWorkout * Math.min(Math.max(w.count, 0), POWER_XP.maxPerDay), 0);

  let bonusCount = 0;
  switch (season.theme) {
    case 'protein':
      bonusCount = input.proteinTargetG > 0 ? days.filter((d) => d.mealCount > 0 && d.proteinG >= input.proteinTargetG).length : 0;
      break;
    case 'move':
      bonusCount = workouts.reduce((n, w) => n + Math.min(Math.max(w.count, 0), 2), 0);
      break;
    case 'chef': {
      const perDay = new Map<LocalDate, number>();
      for (const m of input.meals) {
        if (m.source !== 'idea') continue;
        const d = toAppDay(m.loggedAt, input.timeZone).date;
        if (inSeason(d)) perDay.set(d, (perDay.get(d) ?? 0) + 1);
      }
      bonusCount = [...perDay.values()].reduce((n, c) => n + Math.min(c, 2), 0);
      break;
    }
    case 'flip':
      bonusCount = days.reduce((n, d) => n + Math.max(d.swapsMade, 0), 0);
      break;
    case 'early':
      bonusCount = days.filter((d) => d.mealCount > 0 && d.firstLogMinutes !== null && d.firstLogMinutes < EARLY_BEFORE_MINUTES).length;
      break;
    case 'streak': {
      const logged = new Set(days.filter((d) => d.mealCount > 0).map((d) => d.date));
      bonusCount = [...logged].filter((d) => d > season.start && logged.has(addDays(d, -1))).length;
      break;
    }
  }
  const bonus = bonusCount * THEME_BONUS[season.theme];
  return { total: base + bonus, base, bonus, bonusCount };
}

export interface TierProgress {
  /** 0 (not started) to 12. */
  tier: number;
  /** Points into the next tier, and what it asks for (0 at the top). */
  intoTier: number;
  forNext: number;
  /** 0..1 toward the next tier (1 at the top). */
  progress: number;
}

export function tierFor(points: number): TierProgress {
  const p = Math.max(0, Math.floor(points));
  const tier = Math.min(TIER_COUNT, Math.floor(p / POINTS_PER_TIER));
  if (tier === TIER_COUNT) return { tier, intoTier: 0, forNext: 0, progress: 1 };
  const intoTier = p - tier * POINTS_PER_TIER;
  return { tier, intoTier, forNext: POINTS_PER_TIER, progress: intoTier / POINTS_PER_TIER };
}

export function trophyFor(tier: number): TrophyRank | null {
  return tier >= 12 ? 'gold' : tier >= 8 ? 'silver' : tier >= 4 ? 'bronze' : null;
}

/** The points that win each trophy. */
export const TROPHIES = TROPHY_TIERS.map((tier) => ({ rank: trophyFor(tier)!, points: tier * POINTS_PER_TIER }));

/** The next trophy to win, or null once the season has all three. */
export function nextTrophy(points: number): { rank: TrophyRank; points: number } | null {
  return TROPHIES.find((t) => points < t.points) ?? null;
}

export interface PastSeason {
  season: Season;
  tier: number;
  trophy: TrophyRank | null;
}

/** Finished seasons since the first logged day, newest first, with their trophies. */
export function pastSeasons(today: LocalDate, input: SeasonInput): PastSeason[] {
  const logged = input.days.filter((d) => d.mealCount > 0).map((d) => d.date).sort();
  const first = logged[0];
  const current = seasonNumberOf(today);
  if (!first) return [];
  const out: PastSeason[] = [];
  for (let n = current - 1; n >= Math.max(1, seasonNumberOf(first)); n--) {
    const season = seasonByNumber(n);
    const tier = tierFor(seasonPoints(season, season.end, input).total).tier;
    out.push({ season, tier, trophy: trophyFor(tier) });
  }
  return out;
}
