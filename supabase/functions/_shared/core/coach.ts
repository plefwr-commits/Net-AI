// Stage 2's coach: one short line on Home, from fixed templates filled in by our
// own code with the user's real logs (no Claude). Chosen once per app day and
// kept all day; never the same template two days running; the one shown least
// recently wins. No line until there are 3 days with logs, and none when no
// template qualifies. Every line is true for the data at that moment, never
// about calories under the max, weight, other people, or what was missed.
//
// Definitions (approved): "this week" is Monday to today; breakfast is a meal
// logged 4:00 to 10:59am, lunch 11:00am to 2:59pm; protein_days uses actual
// protein over up to 7 days before today; the streak is the unbroken run of
// logged days.

import { addDays, toAppDay, weekStart } from './days.ts';
import { COACH_TEMPLATE_KEYS, type CoachTemplateKey } from './homeSnapshot.ts';
import { type MealRecord, mealProtein } from './meals.ts';
import type { DayTotals, LocalDate } from './types.ts';
import { findBannedAiPhrase } from './aiText.ts';

/** Words app copy never uses (the coach checks the names it fills in, too). */
export const APP_BANNED_WORDS = /\b(left|remaining|budgets?|goals?)\b/i;

export const COACH_MIN_LOGGED_DAYS = 3;
const BREAKFAST = { from: 4 * 60, to: 11 * 60 };
const LUNCH = { from: 11 * 60, to: 15 * 60 };
const RHYTHM_WINDOW_MINUTES = 120;
const RHYTHM_MIN_DAYS = 4;
const BREAKFAST_PROTEIN_G = 25;
const TOP_FOOD_DAYS = 30;
const ROUND_TO_MINUTES = 15;

export type CoachPick =
  | { key: 'protein_days'; n: number; d: number }
  | { key: 'best_protein_meal'; meal: string; grams: number }
  | { key: 'lunch_rhythm'; minutes: number }
  | { key: 'swaps'; n: number }
  | { key: 'streak'; n: number }
  | { key: 'protein_breakfast'; n: number }
  | { key: 'total_meals'; n: number }
  | { key: 'top_protein_food'; food: string };

export interface CoachInput {
  /** Today's app day. */
  today: LocalDate;
  timeZone: string;
  /** Every app day with its totals (all time). */
  days: readonly DayTotals[];
  /** Meals of the last few weeks (at least 30 days). */
  meals: readonly MealRecord[];
  proteinTargetG: number;
  /** Swaps made, all time. */
  swapCount: number;
  /** The template shown on each app day. */
  shown: ReadonlyMap<LocalDate, CoachTemplateKey>;
}

/** A name we can put in a line: nothing the copy rules ban. */
function speakable(name: string): boolean {
  return !APP_BANNED_WORDS.test(name) && findBannedAiPhrase(name) === null;
}

interface Placed {
  meal: MealRecord;
  date: LocalDate;
  minutes: number;
}

function place(meals: readonly MealRecord[], timeZone: string): Placed[] {
  return meals.map((meal) => {
    const at = toAppDay(meal.loggedAt, timeZone);
    // App-day minutes run past midnight (to 2am); wall-clock windows only use daytime.
    return { meal, date: at.date, minutes: at.minutes };
  });
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The unbroken run of logged days ending today, or yesterday if today has none yet. */
function loggedRun(logged: ReadonlySet<LocalDate>, today: LocalDate): number {
  let day = logged.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (logged.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

/** Every template that qualifies today, in table order. */
export function qualifyingTemplates(input: CoachInput): CoachPick[] {
  const { today, timeZone, days, proteinTargetG } = input;
  const picks: CoachPick[] = [];
  const loggedDays = days.filter((d) => d.mealCount > 0);
  const logged = new Set(loggedDays.map((d) => d.date));
  const totalMeals = loggedDays.reduce((sum, d) => sum + d.mealCount, 0);
  const placed = place(input.meals, timeZone);
  const monday = weekStart(today);
  const thisWeek = placed.filter((p) => p.date >= monday && p.date <= today);

  // protein_days: up to 7 days before today, from the first logged day on.
  const firstLogged = loggedDays.reduce<LocalDate | null>((min, d) => (min === null || d.date < min ? d.date : min), null);
  if (firstLogged !== null) {
    const from = firstLogged > addDays(today, -7) ? firstLogged : addDays(today, -7);
    let d = 0;
    let n = 0;
    for (let day = from; day < today; day = addDays(day, 1)) {
      d += 1;
      const totals = days.find((t) => t.date === day);
      if (totals && totals.proteinG >= proteinTargetG) n += 1;
    }
    if (n >= 2) picks.push({ key: 'protein_days', n, d });
  }

  // best_protein_meal: 5+ meals this week.
  if (thisWeek.length >= 5) {
    const best = thisWeek.reduce((top, p) => (mealProtein(p.meal) > mealProtein(top.meal) ? p : top));
    if (speakable(best.meal.foodName)) picks.push({ key: 'best_protein_meal', meal: best.meal.foodName, grams: Math.round(mealProtein(best.meal)) });
  }

  // lunch_rhythm: the first lunch of each of the last 7 days, 4 of them inside one 2-hour window.
  const lunches: number[] = [];
  for (let i = 7; i >= 1; i--) {
    const day = addDays(today, -i);
    const first = placed
      .filter((p) => p.date === day && p.minutes >= LUNCH.from && p.minutes < LUNCH.to)
      .sort((a, b) => a.minutes - b.minutes)[0];
    if (first) lunches.push(first.minutes);
  }
  lunches.sort((a, b) => a - b);
  let window: number[] = [];
  for (let i = 0; i < lunches.length; i++) {
    const inside = lunches.filter((t) => t >= lunches[i] && t < lunches[i] + RHYTHM_WINDOW_MINUTES);
    if (inside.length > window.length) window = inside;
  }
  if (window.length >= RHYTHM_MIN_DAYS) {
    picks.push({ key: 'lunch_rhythm', minutes: Math.round(median(window) / ROUND_TO_MINUTES) * ROUND_TO_MINUTES });
  }

  // swaps: any swap, all time.
  if (input.swapCount >= 1) picks.push({ key: 'swaps', n: input.swapCount });

  // streak: 3+ logged days in a row.
  const run = loggedRun(logged, today);
  if (run >= 3) picks.push({ key: 'streak', n: run });

  // protein_breakfast: mornings this week whose breakfast had 25g+ protein.
  const breakfastProtein = new Map<LocalDate, number>();
  for (const p of thisWeek) {
    if (p.minutes >= BREAKFAST.from && p.minutes < BREAKFAST.to) {
      breakfastProtein.set(p.date, (breakfastProtein.get(p.date) ?? 0) + mealProtein(p.meal));
    }
  }
  const strongBreakfasts = [...breakfastProtein.values()].filter((g) => g >= BREAKFAST_PROTEIN_G).length;
  if (strongBreakfasts >= 2) picks.push({ key: 'protein_breakfast', n: strongBreakfasts });

  // total_meals: 10+ all time.
  if (totalMeals >= 10) picks.push({ key: 'total_meals', n: totalMeals });

  // top_protein_food: the biggest single source over 30 days (name ignoring case), on 3+ days.
  if (totalMeals >= 10) {
    const since = addDays(today, -(TOP_FOOD_DAYS - 1));
    const byFood = new Map<string, { protein: number; days: Set<LocalDate>; name: string; at: number }>();
    for (const p of placed) {
      if (p.date < since || p.date > today) continue;
      const key = p.meal.foodName.trim().toLowerCase();
      const entry = byFood.get(key) ?? { protein: 0, days: new Set<LocalDate>(), name: p.meal.foodName, at: 0 };
      entry.protein += mealProtein(p.meal);
      entry.days.add(p.date);
      const at = Date.parse(p.meal.loggedAt);
      if (at >= entry.at) {
        entry.at = at;
        entry.name = p.meal.foodName;
      }
      byFood.set(key, entry);
    }
    const top = [...byFood.values()].sort((a, b) => b.protein - a.protein)[0];
    if (top && top.days.size >= 3 && speakable(top.name)) picks.push({ key: 'top_protein_food', food: top.name });
  }

  return picks;
}

export interface CoachChoice {
  pick: CoachPick;
  /** Record it as today's line (the first time it's chosen today). */
  record: boolean;
}

/** Today's coach line, or null. */
export function chooseCoach(input: CoachInput): CoachChoice | null {
  const loggedDays = input.days.filter((d) => d.mealCount > 0).length;
  if (loggedDays < COACH_MIN_LOGGED_DAYS) return null;
  const newest = [...input.shown.keys()].reduce<LocalDate | null>((max, d) => (max === null || d > max ? d : max), null);
  // A time zone change never brings a second line: only a later app day gets one.
  if (newest !== null && newest > input.today) return null;

  const qualifying = qualifyingTemplates(input);
  const todays = input.shown.get(input.today);
  if (todays) {
    const pick = qualifying.find((p) => p.key === todays);
    return pick ? { pick, record: false } : null;
  }

  const yesterdays = input.shown.get(addDays(input.today, -1));
  const lastShown = (key: CoachTemplateKey) =>
    [...input.shown.entries()].reduce<LocalDate | null>((max, [date, k]) => (k === key && (max === null || date > max) ? date : max), null);
  const order = (key: CoachTemplateKey) => COACH_TEMPLATE_KEYS.indexOf(key);
  const candidates = qualifying
    .filter((p) => p.key !== yesterdays)
    .sort((a, b) => {
      const la = lastShown(a.key);
      const lb = lastShown(b.key);
      if (la !== lb) return la === null ? -1 : lb === null ? 1 : la < lb ? -1 : 1;
      return order(a.key) - order(b.key);
    });
  return candidates.length > 0 ? { pick: candidates[0], record: true } : null;
}
