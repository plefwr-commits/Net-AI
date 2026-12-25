// How someone eats, for anything picked from a restaurant: their eating style,
// and what isn't safe while pregnant.

import type { EatingPrefs } from '@core/eatingOut.ts';

import { carefulFood, useFeelGood } from '@/feelGood/feelGood.ts';
import { useProfile } from '@/profile/profile.ts';

export function useEatingPrefs(): EatingPrefs {
  const profile = useProfile();
  const { topics } = useFeelGood();
  const careful = profile !== null && carefulFood(profile, topics);
  return { diet: profile?.diet ?? 'any', avoid: profile?.avoid ?? [], practices: profile?.practices ?? [], ...(careful ? { expecting: true } : {}) };
}
