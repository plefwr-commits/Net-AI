// Coach nudges (Stage 35): what the coach's path needs, the same for Plan my
// day, the next stop screen and the nudges: how they eat, today's dishes from
// Plan your week, each stop's dish, and a nudge's words in the coach's vibe.

import type { CoachVibe } from '@core/coachChat.ts';
import type { FixedStop, PathSlot, PathStop } from '@core/coachMoves.ts';
import type { Nudge } from '@core/coachNudges.ts';
import type { HelpTopic } from '@core/feelGood.ts';
import type { Avoid } from '@core/personal.ts';
import type { LeaveOut, Recipe, RecipePrefs } from '@core/recipes.ts';
import type { ProteinKey } from '@core/taste.ts';
import type { LocalDate } from '@core/types.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { recipeByKey } from '@/coach/coachChat.ts';
import { memoryPicks, rememberWin } from '@/coach/coachMemory.ts';
import { startChef } from '@/cook/chefSession.ts';
import { cookPlanned, markCooked } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { carefulFood, inHerStage } from '@/feelGood/feelGood.ts';
import { herMealsStore } from '@/meal/herMeals.ts';
import { logMeal } from '@/meals/mealActions.ts';
import type { Profile } from '@/profile/profile.ts';

/**
 * How they eat, plus what the app has learned they like (when learning is on)
 * and (Stage 39) what they told the coach: foods to leave out and foods they
 * love. The coach, its nudges, the next stop and the widget all pick with this.
 * `topics` is what they want extra help with (Women part 1); a screen passes it
 * so its dishes follow a change. `notNow` is what she can't face right now, in
 * the stages that have Meals for you; a screen passes that too.
 */
export function coachPrefs(
  profile: Pick<Profile, 'diet' | 'avoid' | 'focus' | 'practices'> & { sex?: Profile['sex']; kitchens?: Profile['kitchens']; pregnantOrBreastfeeding?: boolean; carefulFood?: boolean },
  likes: readonly ProteinKey[],
  memory: { leaveOut: readonly string[]; avoid: readonly Avoid[]; loves: readonly string[] } = memoryPicks(),
  topics?: readonly HelpTopic[],
  notNow: readonly LeaveOut[] = herMealsStore.get().notNow,
): RecipePrefs {
  const hers = inHerStage(profile, topics);
  return {
    diet: profile.diet,
    avoid: [...new Set([...profile.avoid, ...memory.avoid])],
    focus: profile.focus,
    practices: profile.practices,
    ...(profile.kitchens && profile.kitchens.length > 0 ? { kitchens: [...profile.kitchens] } : {}),
    likes: [...likes],
    ...(carefulFood(profile, topics) ? { expecting: true } : {}),
    ...(hers ? { hers: true } : {}),
    ...(hers && notNow.length > 0 ? { notNow: [...notNow] } : {}),
    ...(memory.leaveOut.length > 0 ? { leaveOut: [...memory.leaveOut] } : {}),
    ...(memory.loves.length > 0 ? { loves: [...memory.loves] } : {}),
  };
}

/** A date's dishes from Plan your week that aren't cooked yet, for the path to keep in place. */
export function fixedStops(dishes: readonly PlannedDish[], date: LocalDate): FixedStop[] {
  return dishes.filter((d) => d.date === date && !d.cooked).map((d) => ({ slot: d.slot, id: d.id, name: d.recipe.name, proteinG: d.recipe.proteinG }));
}

export interface StopDish {
  name: string;
  emoji: string | null;
  proteinG: number;
  calories: number;
  minutes: number | null;
  /** A built-in recipe, or the planned dish it came from. */
  recipe: Recipe | null;
  planned: PlannedDish | null;
}

/** The dish at a stop, or null when it's gone (a planned dish removed since). */
export function stopDish(stop: PathStop, dishes: readonly PlannedDish[]): StopDish | null {
  if (stop.planned) {
    const d = dishes.find((x) => x.id === stop.planned?.id);
    if (!d) return null;
    return { name: d.recipe.name, emoji: d.recipe.emoji ?? null, proteinG: d.recipe.proteinG, calories: d.recipe.calories, minutes: d.recipe.minutes ?? null, recipe: null, planned: d };
  }
  const r = recipeByKey(stop.recipeKey);
  return r ? { name: r.name, emoji: null, proteinG: r.proteinG, calories: r.calories, minutes: r.minutes, recipe: r, planned: null } : null;
}

/** A nudge's title and line. Gentle mode always talks chill. */
export function nudgeWords(nudge: Nudge, dish: string, vibe: CoachVibe, name: string | null, gentle: boolean): { title: string; body: string } {
  const v: CoachVibe = gentle ? 'chill' : vibe;
  return {
    title: copy.coachNudge.title(v, nudge.slot, name),
    body: copy.coachNudge.body(v, dish, nudge.stop.proteinG, nudge.afterG, nudge.targetG, nudge.stop.planned !== undefined),
  };
}

/** Cooks a stop's dish in Chef mode; finishing it logs it (and ticks a planned dish off). */
export function cookStop(dish: StopDish, today: LocalDate): void {
  if (dish.planned) {
    cookPlanned(today, dish.planned);
    return;
  }
  const r = dish.recipe;
  if (!r) return;
  startChef({
    recipe: { name: r.name, proteinG: r.proteinG, calories: r.calories, minutes: r.minutes, ingredients: [...r.ingredients], steps: [...r.steps] },
    onMade: () => {
      logMeal({ foodName: r.name, portion: copy.cook.portion, servings: 1, caloriesPerServing: r.calories, proteinGPerServing: r.proteinG, isEstimate: true, source: 'idea', ingredients: r.ingredients });
      track('meal_idea_logged', { meal: r.meal, from: 'coach' });
      // Stage 39: the coach remembers what worked.
      rememberWin(r.name, r.proteinG, r.key);
    },
  });
}

/** "Log it": the stop's dish as eaten, without cooking along (a planned dish is ticked off). */
export function logStop(dish: StopDish, slot: PathSlot, today: LocalDate): void {
  logMeal({ foodName: dish.name, portion: copy.cook.portion, servings: 1, caloriesPerServing: dish.calories, proteinGPerServing: dish.proteinG, isEstimate: true, source: 'idea', ingredients: dish.recipe?.ingredients ?? dish.planned?.recipe.ingredients });
  if (dish.planned) void markCooked(today, dish.planned.id);
  track('coach_stop_logged', { slot, planned: dish.planned !== null });
}
