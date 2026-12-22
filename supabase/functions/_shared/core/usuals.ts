// Stage 4's "Your usuals": the meals someone logs again and again, so they can
// log them again in one tap. Found on the phone from the meals Home already
// has (the last 35 days), so there is no new request.
//
// Meals are grouped by name and portion, ignoring case and spacing. A group
// scores one point per log, plus one more for each log within 2 hours of the
// time of day now (breakfast surfaces in the morning). Ties go to the most
// recent. The newest log in a group gives the numbers and servings.

import { toAppDay } from './days.ts';
import type { MealRecord } from './meals.ts';

export const MAX_USUALS = 8;
const NEAR_NOW_MINUTES = 120;

export interface Usual {
  key: string;
  foodName: string;
  portion: string;
  servings: number;
  caloriesPerServing: number;
  proteinGPerServing: number;
  isEstimate: boolean;
  /** Stage 43: carried over so a re-log grows the same plants. */
  plants?: readonly string[];
  fiberGPerServing?: number;
  /** Times logged in the window. */
  count: number;
  lastLoggedAt: string;
}

const norm = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

export function usualKey(meal: Pick<MealRecord, 'foodName' | 'portion'>): string {
  return `${norm(meal.foodName)}|${norm(meal.portion)}`;
}

function plantBits(meal: MealRecord): Pick<Usual, 'plants' | 'fiberGPerServing'> {
  return {
    ...(meal.plants && meal.plants.length > 0 ? { plants: meal.plants } : {}),
    ...(typeof meal.fiberGPerServing === 'number' ? { fiberGPerServing: meal.fiberGPerServing } : {}),
  };
}

/** Minutes between two app-day times, around the clock. */
function clockGap(a: number, b: number): number {
  const d = Math.abs((a % 1440) - (b % 1440));
  return Math.min(d, 1440 - d);
}

export function findUsuals(meals: Iterable<MealRecord>, nowMs: number, timeZone: string, limit = MAX_USUALS): Usual[] {
  const nowMinutes = toAppDay(nowMs, timeZone).minutes;
  const groups = new Map<string, { usual: Usual; score: number }>();
  for (const meal of meals) {
    const key = usualKey(meal);
    const near = clockGap(toAppDay(meal.loggedAt, timeZone).minutes, nowMinutes) <= NEAR_NOW_MINUTES ? 1 : 0;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        score: 1 + near,
        usual: {
          key,
          foodName: meal.foodName,
          portion: meal.portion,
          servings: meal.servings,
          caloriesPerServing: meal.caloriesPerServing,
          proteinGPerServing: meal.proteinGPerServing,
          isEstimate: meal.isEstimate,
          ...plantBits(meal),
          count: 1,
          lastLoggedAt: meal.loggedAt,
        },
      });
      continue;
    }
    group.score += 1 + near;
    group.usual.count += 1;
    if (Date.parse(meal.loggedAt) > Date.parse(group.usual.lastLoggedAt)) {
      group.usual = {
        key: group.usual.key,
        count: group.usual.count,
        foodName: meal.foodName,
        portion: meal.portion,
        servings: meal.servings,
        caloriesPerServing: meal.caloriesPerServing,
        proteinGPerServing: meal.proteinGPerServing,
        isEstimate: meal.isEstimate,
        ...plantBits(meal),
        lastLoggedAt: meal.loggedAt,
      };
    }
  }
  return [...groups.values()]
    .sort((a, b) => b.score - a.score || Date.parse(b.usual.lastLoggedAt) - Date.parse(a.usual.lastLoggedAt))
    .slice(0, limit)
    .map((g) => g.usual);
}

const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w !== '');

/**
 * What they've logged before that matches a search, best first: every word typed
 * starts a word in the name ("gre yog" finds Greek yogurt). It comes from the
 * phone, so it's there before the food list answers, and with no signal at all.
 */
export function searchPast(past: readonly Usual[], query: string, limit = 3): Usual[] {
  const typed = words(query);
  if (typed.length === 0) return [];
  return past.filter((u) => {
    const name = words(u.foodName);
    return typed.every((t) => name.some((w) => w.startsWith(t)));
  }).slice(0, limit);
}
