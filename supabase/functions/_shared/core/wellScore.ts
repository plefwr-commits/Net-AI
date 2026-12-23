// The Health score with the feel-good features on (women, unless they turn them
// off). The first score (health.ts) is half protein; this one counts the whole
// of looking after yourself: rest, then iron, calcium and fiber, then protein,
// moving and logging. Each counts the same.
//
// Three promises, and the tests hold them:
// - Most days is plenty. Five of the last seven fill a part.
// - A rough night never takes anything away. Rest counts the days with a good
//   night, a rest day or a minute for themselves, so someone up with a baby or
//   with hot flashes can fill it too.
// - Nothing logged or answered ever lowers it on the day, and food only adds.
//
// While pregnant, or with a new baby, moving is left out: when to start again
// is between them and their doctor. Pure; nothing here is sent anywhere.

import { addDays } from './days.ts';
import { type DayType, sleepNeed, type SleepQuality } from './dayCheckin.ts';
import { ageOn } from './eligibility.ts';
import type { DishTag, FeelGoodDay } from './feelGood.ts';
import { ACTIVE_MINUTES_WEEK, type HealthInput, type ScoreLabel, scoreLabel } from './health.ts';
import { hardDay, type KindDay } from './kindness.ts';
import type { NutrientWeek } from './nutrients.ts';
import { PROTEIN_G_PER_KG } from './nutrition.ts';
import type { Focus } from './personal.ts';
import type { LocalDate } from './types.ts';

/** In the order they're shown. */
export const WELL_PARTS = ['rest', 'nutrients', 'protein', 'moving', 'showingUp'] as const;
export type WellPart = (typeof WELL_PARTS)[number];

/** Days out of the last seven that fill a part. */
export const PLENTY_DAYS = 5;
/** Good or Great on the feel-good check, and the same on the good morning one. */
const SLEPT_WELL = 4;

export interface MorningCheck {
  date: LocalDate;
  hours: number;
  quality: SleepQuality;
  dayType: DayType;
}

export interface WellInput extends HealthInput {
  focus: Focus | null;
  /** The good morning check-ins. */
  mornings: readonly MorningCheck[];
  /** The feel-good checks. */
  feels: readonly FeelGoodDay[];
  /** Kind things, slow breaths and good things written down. */
  kind: readonly KindDay[];
  week: NutrientWeek;
  fiberTargetG: number;
  /** Pregnant, breastfeeding, or asked for help with a new baby. */
  expecting: boolean;
}

/** The one small thing that would help most today. */
export type WellNext = { part: Exclude<WellPart, 'nutrients'> } | { part: 'nutrients'; nutrient: DishTag };

export interface WellScore {
  /** 0 to 100. */
  score: number;
  parts: { key: WellPart; fill: number }[];
  label: ScoreLabel;
  /** Null when today has nothing more to ask. */
  next: WellNext | null;
}

/** When two parts are just as low, what matters most to them goes first. */
const TIE_ORDER: Record<Focus | 'none', readonly WellPart[]> = {
  strength: ['protein', 'nutrients', 'rest', 'moving', 'showingUp'],
  energy: ['rest', 'nutrients', 'protein', 'moving', 'showingUp'],
  health: ['nutrients', 'moving', 'rest', 'protein', 'showingUp'],
  confidence: ['rest', 'moving', 'nutrients', 'protein', 'showingUp'],
  performance: ['moving', 'protein', 'rest', 'nutrients', 'showingUp'],
  none: WELL_PARTS,
};

const share = (n: number, of: number) => Math.min(1, Math.max(0, n) / of);

/** The days of the last seven with a good night, a rest day or a minute for themselves. */
export function restedDays(input: Pick<WellInput, 'mornings' | 'feels' | 'kind' | 'profile' | 'today'>): Set<LocalDate> {
  const { today } = input;
  const from = addDays(today, -6);
  const need = sleepNeed(ageOn(input.profile.birthDate, today));
  const days = [
    ...input.mornings.filter((m) => m.hours >= need.min || m.quality >= SLEPT_WELL || m.dayType === 'rest'),
    ...input.feels.filter((d) => d.sleep >= SLEPT_WELL),
    ...input.kind.filter((d) => d.kind !== null || d.breath || d.note !== null),
  ].map((d) => d.date);
  return new Set(days.filter((d) => d >= from && d <= today));
}

export function wellScore(input: WellInput): WellScore {
  const { profile, today, week, fiberTargetG } = input;
  const from = addDays(today, -6);
  const logged = input.days.filter((d) => d.date >= from && d.date <= today && d.mealCount > 0);
  const loggedToday = logged.some((d) => d.date === today);

  // Protein on the days they logged. Today joins in once it helps, so breakfast never lowers the score.
  const aim = PROTEIN_G_PER_KG[profile.goal] * profile.weightKg;
  const average = (days: typeof logged) => (days.length > 0 ? days.reduce((n, d) => n + d.proteinG, 0) / days.length : 0);
  const protein = share(Math.max(average(logged), average(logged.filter((d) => d.date !== today))), aim);
  const proteinToday = logged.find((d) => d.date === today)?.proteinG ?? 0;

  const nutrients: Record<DishTag, number> = {
    iron: share(week.iron.daysHad, PLENTY_DAYS),
    calcium: share(week.calcium.daysHad, PLENTY_DAYS),
    // Every gram adds: a day counts for as much of the amount as it had.
    fiber: share(fiberTargetG > 0 ? week.fiber.days.reduce((n, d) => n + share(d.grams, fiberTargetG), 0) : 0, PLENTY_DAYS),
  };

  const rested = restedDays(input);
  const moves = input.workouts.filter((w) => w.date >= from && w.date <= today);
  const minutes = moves.reduce((n, w) => n + w.minutes * (w.intensity === 'hard' ? 2 : 1), 0);

  const fill: Record<WellPart, number> = {
    rest: share(rested.size, PLENTY_DAYS),
    nutrients: (nutrients.iron + nutrients.calcium + nutrients.fiber) / 3,
    protein,
    moving: share(minutes, ACTIVE_MINUTES_WEEK),
    showingUp: share(logged.length, PLENTY_DAYS),
  };
  const counted = WELL_PARTS.filter((k) => k !== 'moving' || !input.expecting);
  const score = Math.round((100 * counted.reduce((n, k) => n + fill[k], 0)) / counted.length);

  // What today can still add to. A thing that's done today isn't asked for twice.
  const had = (days: readonly { date: LocalDate; had: boolean }[]) => days.some((d) => d.date === today && d.had);
  const open: Record<DishTag, boolean> = {
    iron: !had(week.iron.days),
    calcium: !had(week.calcium.days),
    fiber: !week.fiber.days.some((d) => d.date === today && d.hit),
  };
  const nutrient = (['iron', 'calcium', 'fiber'] as const).filter((k) => open[k] && nutrients[k] < 1).sort((a, b) => nutrients[a] - nutrients[b])[0];
  const restingToday = input.mornings.some((m) => m.date === today && m.dayType === 'rest');
  const can: Record<WellPart, boolean> = {
    rest: !rested.has(today),
    nutrients: nutrient !== undefined,
    protein: proteinToday < aim,
    moving: !restingToday && !moves.some((w) => w.date === today),
    showingUp: !loggedToday,
  };
  const order = TIE_ORDER[input.focus ?? 'none'];
  const lowest = counted.filter((k) => fill[k] < 1 && can[k]).sort((a, b) => fill[a] - fill[b] || order.indexOf(a) - order.indexOf(b))[0];
  const hard = hardDay(input.feels.find((d) => d.date === today) ?? null);
  // A hard day asks for rest and nothing else. With nothing logged all week, one meal comes first: the food parts need it.
  const part: WellPart | undefined = hard ? (can.rest ? 'rest' : undefined) : logged.length === 0 ? 'showingUp' : lowest;
  const next: WellNext | null = part === undefined ? null : part === 'nutrients' ? { part, nutrient: nutrient! } : { part };

  return { score, parts: counted.map((key) => ({ key, fill: fill[key] })), label: scoreLabel(score), next };
}
