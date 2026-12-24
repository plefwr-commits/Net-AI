// The Meal ideas deck's state, outside React so a swipe (which finishes in an
// animation callback) and the buttons go through the same steps.

import { router } from 'expo-router';
import { Animated } from 'react-native';

import type { AiLimitScope } from '@core/aiLimits.ts';
import type { MealIdea, MealKind } from '@core/aiSchemas.ts';

import { track } from '@/analytics/index.ts';
import { reduceMotionNow } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { createStore } from '@/state/store.ts';
import { duration, size } from '@/theme/tokens.ts';

import type { House } from './house.ts';
import { requestMealIdeas } from './ideasApi.ts';

export type DeckState =
  | { kind: 'pick' }
  | { kind: 'loading'; meal: MealKind }
  /** `house` when the cards are the app's own recipes, not Claude's. */
  | { kind: 'deck'; meal: MealKind; ideas: MealIdea[]; index: number; atMax: boolean; house: House | null }
  | { kind: 'done'; meal: MealKind }
  | { kind: 'fallback'; meal: MealKind }
  | { kind: 'limit'; scope: AiLimitScope };

export const deckStore = createStore<DeckState>({ kind: 'pick' });

/** The top card's drag. Reset to 0 for every new card. */
export const deckDrag = new Animated.Value(0);

/** A drag ends with the finger lifting on the card; that lift is not a tap. */
const TAP_AFTER_DRAG_MS = 350;
let lastDragAt = 0;

export function noteDrag(): void {
  lastDragAt = Date.now();
}

export function justDragged(): boolean {
  return Date.now() - lastDragAt < TAP_AFTER_DRAG_MS;
}

export interface DayNumbers {
  kcal: number;
  proteinG: number;
  workoutBonusKcal: number;
}

/** `suits` is the last check on Claude's (food that's safe while pregnant). Claude's five, or the app's own five when Claude can't answer. Only a way of eating with no recipe at all sees neither. */
export async function deal(meal: MealKind, day: DayNumbers, own: () => { ideas: MealIdea[]; atMax: boolean }, suits: (idea: MealIdea) => boolean = () => true): Promise<void> {
  if (deckStore.get().kind === 'loading') return;
  deckStore.set({ kind: 'loading', meal });
  deckDrag.setValue(0);
  const result = await requestMealIdeas({ meal, ...day });
  const dealt = result.status === 'ok' ? result.ideas.filter(suits) : [];
  if (result.status === 'ok' && dealt.length > 0) {
    deckStore.set({ kind: 'deck', meal, ideas: dealt, index: 0, atMax: result.atMax, house: null });
    track('meal_ideas_dealt', { meal, count: dealt.length });
    return;
  }
  const { ideas, atMax } = own();
  if (ideas.length > 0) {
    deckStore.set({ kind: 'deck', meal, ideas, index: 0, atMax, house: { limit: result.status === 'limit' ? result.scope : null } });
    track('meal_ideas_dealt', { meal, count: ideas.length, own: true });
  } else if (result.status === 'limit') {
    deckStore.set({ kind: 'limit', scope: result.scope });
  } else {
    deckStore.set({ kind: 'fallback', meal });
  }
}

/** To Today, from the Ideas tab or anywhere else. */
function goHome() {
  router.navigate('/home');
}

/** Logs the top idea (from a swipe, or Chef mode after cooking it); the deck starts over. */
export function logTopIdea(from: 'deck' | 'chef' = 'deck'): boolean {
  const state = deckStore.get();
  if (state.kind !== 'deck') return false;
  const idea = state.ideas[state.index];
  const meal = logMeal({
    foodName: idea.name,
    portion: idea.portion,
    servings: 1,
    caloriesPerServing: idea.calories,
    proteinGPerServing: idea.protein_g,
    isEstimate: true,
    source: 'idea',
    ingredients: idea.ingredients,
  });
  if (!meal) return false;
  track('meal_idea_logged', from === 'chef' ? { meal: state.meal, position: state.index + 1, cooked: true } : { meal: state.meal, position: state.index + 1 });
  deckStore.set({ kind: 'pick' });
  return true;
}

/** Logs the top idea or moves past it. */
export function decide(choice: 'log' | 'skip'): void {
  const state = deckStore.get();
  if (state.kind !== 'deck') return;
  deckDrag.setValue(0);
  if (choice === 'log') {
    if (logTopIdea()) goHome();
    return;
  }
  playHaptic('cardFlip');
  const next = state.index + 1;
  deckStore.set(next < state.ideas.length ? { ...state, index: next } : { kind: 'done', meal: state.meal });
}

/** The card flies off the way it was decided, then the decision happens. Instant with Reduce Motion. */
export function flyAway(choice: 'log' | 'skip'): void {
  if (deckStore.get().kind !== 'deck') return;
  if (reduceMotionNow()) {
    decide(choice);
    return;
  }
  Animated.timing(deckDrag, {
    toValue: (choice === 'log' ? 1 : -1) * size.ideaFlyDistance,
    duration: duration.ideaFly,
    useNativeDriver: true,
  }).start(({ finished }) => {
    if (finished) decide(choice);
  });
}

/** Puts a card that wasn't dragged far enough back in the middle. */
export function settleBack(): void {
  Animated.spring(deckDrag, { toValue: 0, useNativeDriver: true }).start();
}

export function resetDeck(): void {
  deckDrag.setValue(0);
  deckStore.set({ kind: 'pick' });
}
