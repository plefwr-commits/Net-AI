// The app's own recipes for "What fits next?" and Meal ideas when Claude can't
// answer: offline, slow, or today's AI uses are spent. The picking is
// @core/houseIdeas; this gives it the person's day and how they eat, and deals
// different dishes each time it's asked.

import { type HouseDay, houseFit, houseIdeas } from '@core/houseIdeas.ts';
import type { AiLimitScope } from '@core/aiLimits.ts';
import type { MealIdea, MealKind, WhatFitsResult } from '@core/aiSchemas.ts';
import type { HomeState } from '@core/homeState.ts';
import type { RecipePrefs } from '@core/recipes.ts';
import { isAtOrOverMax } from '@core/status.ts';

import { copy } from '@/copy/en-US.ts';

/** Why the dishes are the app's own. `limit` is null when Claude just couldn't be reached. */
export interface House {
  limit: AiLimitScope | null;
}

const turns = { ideas: 0, fits: 0 };

function houseDay(state: Pick<HomeState, 'targets' | 'today'>): HouseDay {
  const { targets, today } = state;
  return {
    date: today.date,
    roomKcal: Math.max(0, targets.calories - today.calories),
    atMax: isAtOrOverMax(targets.mode, targets.calories, today.calories),
    hasMax: targets.mode === 'max',
  };
}

export function dealHouse(meal: MealKind, state: Pick<HomeState, 'targets' | 'today'>, prefs: RecipePrefs): { ideas: MealIdea[]; atMax: boolean } {
  const day = houseDay(state);
  return { ideas: houseIdeas(meal, prefs, day, turns.ideas++, copy.cook.portion), atMax: day.atMax };
}

export function fitFromHouse(meal: MealKind, state: Pick<HomeState, 'targets' | 'today'>, prefs: RecipePrefs): { suggestion: WhatFitsResult | null; atMax: boolean } {
  const day = houseDay(state);
  return { suggestion: houseFit(meal, prefs, day, turns.fits++, copy.cook.portion), atMax: day.atMax };
}

export function resetHouseTurns(): void {
  turns.ideas = 0;
  turns.fits = 0;
}
