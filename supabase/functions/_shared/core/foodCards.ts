// What's inside a gift: a gold food card with one true, useful thing about that
// food. Twenty-eight of them, a season's worth. The words are in the copy
// (rewardsCopy.ts) under the same keys, and so are the sources.
//
// A card only comes to someone who eats that food: their diet, what they avoid
// and how they eat decide the set, and the ones for expecting mothers leave out
// what they'd be told to be careful with. Pure.

import { dayNumber } from './days.ts';
import { type Avoid, type Diet, type Practice, suitsDiet, suitsPractices } from './personal.ts';
import type { LocalDate } from './types.ts';

interface CardRule {
  /** The strictest way of eating it belongs to. */
  diet: Diet;
  avoid?: readonly Avoid[];
  /** What it's made of, in the words the practices look for (kosher, keto, no beef). */
  of: string;
  /** Left out while expecting. */
  careful?: true;
}

export const FOOD_CARDS = {
  lentils: { diet: 'vegan', of: 'lentils' },
  banana: { diet: 'vegan', of: 'banana' },
  salmon: { diet: 'pescatarian', avoid: ['fish'], of: 'salmon' },
  popcorn: { diet: 'vegan', of: 'popcorn corn' },
  yogurt: { diet: 'vegetarian', avoid: ['dairy'], of: 'yogurt' },
  redPepper: { diet: 'vegan', of: 'red pepper' },
  peanuts: { diet: 'vegan', avoid: ['nuts'], of: 'peanut' },
  egg: { diet: 'vegetarian', avoid: ['eggs'], of: 'egg' },
  darkGreens: { diet: 'vegan', of: 'spinach' },
  pasta: { diet: 'vegan', avoid: ['gluten'], of: 'pasta' },
  pineapple: { diet: 'vegan', of: 'pineapple' },
  chicken: { diet: 'any', of: 'chicken' },
  tea: { diet: 'vegan', of: 'tea' },
  potato: { diet: 'vegan', of: 'potato' },
  edamame: { diet: 'vegan', avoid: ['soy'], of: 'edamame beans' },
  water: { diet: 'vegan', of: 'water' },
  agedCheese: { diet: 'vegetarian', avoid: ['dairy'], of: 'cheese' },
  carrots: { diet: 'vegan', of: 'carrots' },
  beef: { diet: 'any', of: 'beef' },
  beans: { diet: 'vegan', of: 'beans' },
  apple: { diet: 'vegan', of: 'apple' },
  darkChocolate: { diet: 'vegetarian', avoid: ['dairy'], of: 'chocolate sugar' },
  cornTortillas: { diet: 'vegan', of: 'corn tortilla' },
  smoothie: { diet: 'vegetarian', of: 'fruit' },
  brownRice: { diet: 'vegan', of: 'rice' },
  tomatoes: { diet: 'vegan', of: 'tomato' },
  wholeGrainBread: { diet: 'vegan', avoid: ['gluten'], of: 'bread' },
  seaweed: { diet: 'vegan', avoid: ['fish', 'shellfish'], of: 'seaweed', careful: true },
} as const satisfies Record<string, CardRule>;

export type CardKey = keyof typeof FOOD_CARDS;
export const CARD_KEYS = Object.keys(FOOD_CARDS) as CardKey[];

export const isCard = (v: unknown): v is CardKey => (CARD_KEYS as readonly unknown[]).includes(v);

export interface CardTaste {
  diet: Diet;
  avoid: readonly Avoid[];
  practices: readonly Practice[];
  expecting: boolean;
}

/** Cards sit three to a row (their names need the room), so a set is always whole rows. */
export const CARDS_PER_ROW = 3;

/** The cards this person can find. */
export function cardSet(taste: CardTaste): CardKey[] {
  const mine = CARD_KEYS.filter((k) => {
    const rule: CardRule = FOOD_CARDS[k];
    return (
      suitsDiet(rule.diet, taste.diet) &&
      !(rule.avoid ?? []).some((a) => taste.avoid.includes(a)) &&
      !(rule.careful && taste.expecting) &&
      suitsPractices(rule.of, [], taste.practices)
    );
  });
  return mine.slice(0, Math.max(CARDS_PER_ROW, Math.floor(mine.length / CARDS_PER_ROW) * CARDS_PER_ROW));
}

/**
 * The card in a day's gift: one they don't have yet. Once they have them all, the
 * one they haven't seen for longest comes back.
 */
export function cardFor(input: { date: LocalDate; set: readonly CardKey[]; opened: readonly { date: LocalDate; card: CardKey }[] }): { card: CardKey; isNew: boolean } {
  const last = new Map<CardKey, LocalDate>();
  for (const o of input.opened) if (o.date > (last.get(o.card) ?? '')) last.set(o.card, o.date);
  const fresh = input.set.filter((k) => !last.has(k));
  if (fresh.length > 0) {
    const n = fresh.length;
    return { card: fresh[(((dayNumber(input.date) * 7) % n) + n) % n], isNew: true };
  }
  const oldest = [...input.set].sort((a, b) => (last.get(a) ?? '').localeCompare(last.get(b) ?? ''));
  return { card: oldest[0], isNew: false };
}

/** The collection: the cards they have, and how many there are in all. A card from before a change of diet stays, and counts. */
export function collection(set: readonly CardKey[], opened: readonly { date: LocalDate; card: CardKey }[]): { held: CardKey[]; total: number } {
  const held = cardsHeld(opened);
  return { held, total: new Set([...set, ...held]).size };
}

/** The cards they have, newest first, each once. */
export function cardsHeld(opened: readonly { date: LocalDate; card: CardKey }[]): CardKey[] {
  return [...new Set([...opened].sort((a, b) => b.date.localeCompare(a.date)).map((o) => o.card))];
}
