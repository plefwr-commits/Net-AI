// The gold lid a dish waits under, on the food drawings' own 48 by 48 grid and in
// their paints, and the plate it stands on, drawn apart so the lid can lift off.

import type { FoodShape } from './foodArt.ts';

export const LID: readonly FoodShape[] = [
  ['amber', 'M20.8 10.2a3.2 3.2 0 0 1 6.4 0 3.2 3.2 0 0 1-6.4 0Z'],
  ['bright', 'M6 37.5C6 22.5 13.2 13 24 13s18 9.5 18 24.5Z'],
  ['creamFlat', 'M11.2 33c.4-8.2 3.6-13.4 9.3-15.6 1.2-.4 1.8.9.8 1.6-4.3 2.9-6.7 7.3-7.4 13.9-.2 1.5-2.7 1.6-2.7.1Z'],
  ['amber', 'M5.2 36h37.6a1.9 1.9 0 0 1 0 3.8H5.2a1.9 1.9 0 0 1 0-3.8Z'],
];

export const LID_PLATE: readonly FoodShape[] = [['marble', 'M2.5 39.8h43c0 2.6-3.2 4.2-7.5 4.2H10c-4.3 0-7.5-1.6-7.5-4.2Z']];

/** A four-pointed glint. */
export const GLINT = 'M12 0C12.8 7 17 11.2 24 12 17 12.8 12.8 17 12 24 11.2 17 7 12.8 0 12 7 11.2 11.2 7 12 0Z';
