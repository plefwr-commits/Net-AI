// What drops into Chef mode's bowl as each ingredient is ticked: its own drawing
// when there's one that's truly of it, or the small thing that stands for its kind.

import type { Filler } from '@/art/bowlArt.ts';
import type { FoodArtName } from '@/art/foodArt.ts';
import { ingredientArt } from '@/art/foodArtFor.ts';

export type BowlPiece = { art: FoodArtName } | { filler: Filler };

/** As many as stand in it without hiding each other. */
export const BOWL_PLACES = 5;

/** What each stands for. The one named first wins ("Lettuce, tomato" is a leaf). */
const SORTS: readonly (readonly [Filler, RegExp])[] = [
  [
    'leaf',
    /\b(?:lettuce|spinach|kale|arugula|cabbage|slaw|basil|cilantro|parsley|mint|dill|green onions?|scallions?|chives|herbs|greens|bok choy|broccoli|zucchini|cucumber|avocado|celery|bell pepper|vegetables|lechuga|espinacas?|rucula|repollo|col|albahaca|perejil|hierbabuena|eneldo|cebollin|hierbas|brocoli|calabacita|pepino|aguacate|apio|pimiento|verduras?|vegetales)\b/,
  ],
  [
    'round',
    /\b(?:tomato(?:es)?|potato(?:es)?|onions?|garlic|lemon|limes?|oranges?|peach(?:es)?|(?:\w*)berries|fruit|jalapeno|tomates?|papas?|camotes?|cebollas?|ajo|limon(?:es)?|naranjas?|duraznos?|frutos rojos|fresas|arandanos|frutas?)\b(?! (?:sauce|juice))/,
  ],
  ['roll', /\b(?:flatbread|buns?|tortillas?(?! chips)|pita|wrap|bagel|naan|arepas?|tostadas?|crackers?|rolls?|pan(?! molido)|bolillo|galletas?)\b/],
  ['block', /\b(?:tofu|tempeh|seitan|paneer|(?<!peanut )butter(?! lettuce)|mantequilla)\b/],
  ['bottle', /\b(?:oil|sauce|salsa|milk|vinegar|juice|broth|stock|syrup|honey|water|dressing|vinaigrette|marinara|sriracha|aceite|leche|vinagre|jugo|caldo|miel|jarabe|agua|aderezo|vinagreta)\b/],
];
/** Out of a jar whatever it's made of ("Garlic powder"). */
const DRY = /\b(?:powder|dried|en polvo|seasoning|sazonador|oat flour)\b/;

export function bowlPiece(line: string): BowlPiece {
  const art = ingredientArt(line);
  if (art) return { art };
  const words = line
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (DRY.test(words)) return { filler: 'jar' };
  let first: { at: number; filler: Filler } | null = null;
  for (const [filler, names] of SORTS) {
    const at = words.search(names);
    if (at >= 0 && (first === null || at < first.at)) first = { at, filler };
  }
  return { filler: first?.filler ?? 'jar' };
}

/** Which ingredient stands in each place: the last one ticked of those that share it. `ticked` is in the order they were. */
export function bowlPlaces(ticked: Iterable<number>): readonly (number | null)[] {
  const places: (number | null)[] = Array.from({ length: BOWL_PLACES }, () => null);
  for (const i of ticked) places[i % BOWL_PLACES] = i;
  return places;
}
