// "Cook this" from a built-in recipe card (Home, GLP-1 and cycle-aware mode):
// opens Chef mode, and "I made it" logs one serving. The event is the same
// everywhere, so nothing says which mode the card came from.

import type { Recipe } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { copy } from '@/copy/en-US.ts';
import { logMeal } from '@/meals/mealActions.ts';

import { startChef } from './chefSession.ts';

export function cookRecipe(recipe: Recipe): void {
  startChef({
    recipe: { name: recipe.name, proteinG: recipe.proteinG, calories: recipe.calories, minutes: recipe.minutes, ingredients: recipe.ingredients, steps: recipe.steps },
    onMade: () => {
      logMeal({
        foodName: recipe.name,
        portion: copy.cook.portion,
        servings: 1,
        caloriesPerServing: recipe.calories,
        proteinGPerServing: recipe.proteinG,
        isEstimate: true,
        source: 'idea',
        ingredients: recipe.ingredients,
      });
      track('meal_idea_logged', { meal: recipe.meal, from: 'cook_this' });
    },
  });
}
