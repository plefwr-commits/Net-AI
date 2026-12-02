// Plan your week (Stage 22): a dish for each of the next seven days, for
// breakfast, lunch or dinner. "Fill my week" picks them: cookbook favorites
// first, then built-in recipes for that meal (already in the user's diet,
// focus and loved proteins order), never the same dish twice in a week, a
// different start each day. Kept on the phone (cook/weekPlan.ts).

import { addDays, dayNumber } from './days.ts';
import type { LocalDate } from './types.ts';

export const PLAN_SLOTS = ['breakfast', 'lunch', 'dinner'] as const;
export type PlanSlot = (typeof PLAN_SLOTS)[number];
export const PLAN_DAYS = 7;
/** Days kept after they pass (for "cooked this week"). */
export const PLAN_KEEP_DAYS = 7;

/** A dish as the plan keeps it: everything Chef mode needs. */
export interface PlanRecipe {
  name: string;
  emoji?: string | null;
  proteinG: number;
  calories: number;
  minutes?: number | null;
  ingredients: readonly string[];
  steps: readonly string[];
}

export interface PlannedDish {
  id: string;
  date: LocalDate;
  slot: PlanSlot;
  recipe: PlanRecipe;
  cooked: boolean;
}

/** Today and the six days after. */
export function planDates(today: LocalDate): LocalDate[] {
  return Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i));
}

export function dishOn(plan: readonly PlannedDish[], date: LocalDate, slot: PlanSlot): PlannedDish | null {
  return plan.find((d) => d.date === date && d.slot === slot) ?? null;
}

const key = (name: string) => name.trim().toLowerCase();

/** Candidates in order, without repeats (by name). */
export function planCandidates(cookbook: readonly PlanRecipe[], recipes: readonly PlanRecipe[]): PlanRecipe[] {
  const seen = new Set<string>();
  return [...cookbook, ...recipes].filter((r) => {
    const k = key(r.name);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Fills every empty day of the week for a meal. Skips dishes already planned
 * that week for that meal; starts at a different place each day so two weeks
 * don't look the same. Returns only the new dishes (ids from `newId`).
 */
export function fillWeek(input: {
  plan: readonly PlannedDish[];
  today: LocalDate;
  slot: PlanSlot;
  /** Cookbook favorites: these go first, in order. */
  favorites: readonly PlanRecipe[];
  /** Built-in recipes for the meal, in the user's order: these rotate by day. */
  recipes: readonly PlanRecipe[];
  newId: () => string;
}): PlannedDish[] {
  const dates = planDates(input.today);
  const used = new Set(input.plan.filter((d) => d.slot === input.slot && dates.includes(d.date)).map((d) => key(d.recipe.name)));
  const n = input.recipes.length;
  const start = n === 0 ? 0 : ((dayNumber(input.today) % n) + n) % n;
  const order = planCandidates(input.favorites, [...input.recipes.slice(start), ...input.recipes.slice(0, start)]);
  if (order.length === 0) return [];
  const added: PlannedDish[] = [];
  for (const date of dates) {
    if (dishOn(input.plan, date, input.slot)) continue;
    const next = order.find((r) => !used.has(key(r.name))) ?? order[added.length % order.length];
    used.add(key(next.name));
    added.push({ id: input.newId(), date, slot: input.slot, recipe: next, cooked: false });
  }
  return added;
}

/** "Swap it": the next candidate not already in that week's plan for that meal. */
export function swapDish(plan: readonly PlannedDish[], dish: PlannedDish, candidates: readonly PlanRecipe[], today: LocalDate): PlanRecipe | null {
  const dates = planDates(today);
  const used = new Set(plan.filter((d) => d.slot === dish.slot && dates.includes(d.date)).map((d) => key(d.recipe.name)));
  const at = candidates.findIndex((c) => key(c.name) === key(dish.recipe.name));
  const order = at < 0 ? candidates : [...candidates.slice(at + 1), ...candidates.slice(0, at)];
  return order.find((c) => !used.has(key(c.name))) ?? null;
}

/** Old days go; the rest stay. */
export function prunePlan(plan: readonly PlannedDish[], today: LocalDate): PlannedDish[] {
  const from = addDays(today, -PLAN_KEEP_DAYS);
  return plan.filter((d) => d.date >= from);
}

/** The week at a glance for one meal: planned, cooked and every day. */
export function weekProgress(plan: readonly PlannedDish[], today: LocalDate, slot: PlanSlot): { planned: number; cooked: number; days: number } {
  const dates = planDates(today);
  const inWeek = plan.filter((d) => d.slot === slot && dates.includes(d.date));
  return { planned: inWeek.length, cooked: inWeek.filter((d) => d.cooked).length, days: dates.length };
}

/** Planned protein on a day, every meal. */
export function plannedProtein(plan: readonly PlannedDish[], date: LocalDate): number {
  return Math.round(plan.filter((d) => d.date === date).reduce((n, d) => n + d.recipe.proteinG, 0));
}

/** The meal of the day for "tonight": the plan's slot now (snacks have none). */
export function slotForMeal(meal: 'breakfast' | 'lunch' | 'dinner' | 'snack'): PlanSlot | null {
  return meal === 'snack' ? null : meal;
}

/** Reads a stored plan, dropping anything broken. */
export function parsePlan(value: unknown): PlannedDish[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v): PlannedDish[] => {
    if (!v || typeof v !== 'object') return [];
    const d = v as Record<string, unknown>;
    const r = d.recipe as Record<string, unknown> | undefined;
    if (typeof d.id !== 'string' || typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return [];
    if (!(PLAN_SLOTS as readonly unknown[]).includes(d.slot) || !r || typeof r.name !== 'string' || !Array.isArray(r.steps)) return [];
    const strings = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
    return [
      {
        id: d.id,
        date: d.date,
        slot: d.slot as PlanSlot,
        cooked: d.cooked === true,
        recipe: {
          name: r.name,
          emoji: typeof r.emoji === 'string' ? r.emoji : null,
          proteinG: Number(r.proteinG) || 0,
          calories: Number(r.calories) || 0,
          minutes: typeof r.minutes === 'number' ? r.minutes : null,
          ingredients: strings(r.ingredients),
          steps: strings(r.steps),
        },
      },
    ];
  });
}
