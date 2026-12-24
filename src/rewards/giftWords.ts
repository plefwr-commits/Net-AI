// A gift's one thing in words, its icon and where it's done.

import type { Href } from 'expo-router';

import type { CardKey } from '@core/foodCards.ts';
import type { GiftStep, GiftThing } from '@core/gift.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { copy } from '@/copy/en-US.ts';

const isProtein = (thing: GiftThing) => thing === 'protein_target' || thing === 'protein_half_by_2' || thing === 'protein_30_meal';

/** With numbers off, protein is said without grams. */
export function giftTitle(step: Pick<GiftStep, 'thing' | 'need'>, numbersOff = false): string {
  const { things, quiet } = copy.rewards.gift;
  switch (step.thing) {
    case 'protein_target':
    case 'protein_half_by_2':
    case 'protein_30_meal':
      return numbersOff ? quiet[step.thing] : things[step.thing](step.need);
    default:
      return things[step.thing];
  }
}

/** How far along it is, for the things that take more than one go. */
export function giftProgress(step: GiftStep, numbersOff = false): string | null {
  if (step.need === 1) return null;
  if (isProtein(step.thing)) return numbersOff ? null : copy.rewards.gift.grams(step.current, step.need);
  return copy.rewards.gift.count(step.current, step.need);
}

/** Where it's done. Water has no page: its button fills a glass. "What should I eat?" is there for the people who have it. */
export function giftRoute(thing: GiftThing, dinnerShows: boolean): Href | null {
  switch (thing) {
    case 'log_meal':
    case 'two_meals':
    case 'three_meals':
    case 'log_early':
      return '/log';
    case 'protein_target':
    case 'protein_half_by_2':
    case 'protein_30_meal':
      return dinnerShows ? '/eat' : '/ideas';
    case 'swap':
      return '/swap';
    case 'workout':
      return '/workout';
    case 'idea':
      return '/ideas';
    case 'plant':
      return '/garden';
    case 'water':
      return null;
    case 'dinner':
      return { pathname: '/eat', params: { when: 'tonight' } };
  }
}

/** Each food card's drawing. */
export const CARD_ART: Record<CardKey, FoodArtName> = {
  lentils: 'soup',
  banana: 'banana',
  salmon: 'fish',
  popcorn: 'chips',
  yogurt: 'yogurt',
  redPepper: 'skewer',
  peanuts: 'peanut',
  egg: 'egg',
  darkGreens: 'salad',
  pasta: 'pasta',
  pineapple: 'pineapple',
  chicken: 'drumstick',
  tea: 'coffee',
  potato: 'fries',
  edamame: 'pod',
  water: 'drink',
  agedCheese: 'cheese',
  carrots: 'carrot',
  beef: 'steak',
  beans: 'wrap',
  apple: 'apple',
  darkChocolate: 'chocolate',
  cornTortillas: 'taco',
  smoothie: 'shake',
  brownRice: 'rice',
  tomatoes: 'curry',
  wholeGrainBread: 'toast',
  seaweed: 'sushi',
};
