// The gift: a marble box with a gold ribbon and a bow, on the food drawings' own
// 48 by 48 grid and in their paints. The lid is drawn apart from the box so it
// can lift off when the gift opens.

import type { FoodShape } from './foodArt.ts';

/** The box without its lid. */
export const GIFT_BOX: readonly FoodShape[] = [
  ['marble', 'M8 22h32v18a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3Z'],
  ['creamFlat', 'M8.8 36.5h30.4V40a2.2 2.2 0 0 1-2.2 2.2H11A2.2 2.2 0 0 1 8.8 40Z'],
  ['bright', 'M20 22h8v21h-8Z'],
  ['lineSoft', 'M12 27.5h4.5M31.5 27.5h4.5'],
];

/** The lid with its bow. */
export const GIFT_LID: readonly FoodShape[] = [
  // The bow's two tails, then its loops and the knot.
  ['bright', 'M22.5 13.5l-6 3.2 1.2-5.4Z'],
  ['bright', 'M25.5 13.5l6 3.2-1.2-5.4Z'],
  ['bright', 'M23.5 12.8C21 5.2 12.4 2.6 11.2 7.2 10.2 11.3 16.6 13.6 23.5 12.8Z'],
  ['bright', 'M24.5 12.8C27 5.2 35.6 2.6 36.8 7.2 37.8 11.3 31.4 13.6 24.5 12.8Z'],
  ['lineSoft', 'M21 11.3C18.8 8.8 16 7.5 14.2 8.2M27 11.3C29.2 8.8 32 7.5 33.8 8.2'],
  ['marble', 'M7.5 14.5h33A2 2 0 0 1 42.5 16.5v4.5a2 2 0 0 1-2 2h-33a2 2 0 0 1-2-2v-4.5a2 2 0 0 1 2-2Z'],
  ['bright', 'M19.5 14.5h9v8.5h-9Z'],
  ['amber', 'M21.2 12.6a2.8 2.8 0 0 1 5.6 0 2.8 2.8 0 0 1-5.6 0Z'],
];
