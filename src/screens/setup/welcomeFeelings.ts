// The first screen's four feelings and the food each one gets. The website's home
// page (scripts/site) shows the same ones, so this file needs nothing from the phone.

import type { FeelLevel, Need } from '@core/feelGood.ts';

/** The four ways a day can start on the first screen: its face, what it asks for, and three dishes that answer it. */
export const WELCOME_FEELINGS = [
  { key: 'tired', face: 1, need: 'energy', dishes: ['turkey-chili', 'lentil-bolognese', 'beef-tacos'] },
  { key: 'stressed', face: 2, need: 'calm', dishes: ['chickpea-salad-sandwich', 'tuna-white-bean-salad', 'shrimp-quinoa-bowl'] },
  { key: 'craving', face: null, need: 'sweet', dishes: ['berry-pea-smoothie', 'cottage-cheese-pineapple', 'banana-protein-shake'] },
  { key: 'good', face: 5, need: 'good', dishes: ['black-bean-quinoa-bowl', 'chicken-shawarma-bowl', 'chicken-burrito-bowl'] },
] as const satisfies readonly { key: string; face: FeelLevel | null; need: Need; dishes: readonly string[] }[];
