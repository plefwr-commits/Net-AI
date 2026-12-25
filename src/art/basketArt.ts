// The market basket, on the food drawings' own 48 by 48 grid and in their paints.
// The back (its handle and the inside) and the front are drawn apart, so what was
// bought can stand in between.

import type { FoodShape } from './foodArt.ts';

export const BASKET_BACK: readonly FoodShape[] = [
  ['line', 'M8.6 28C8.6 9.5 14 3 24 3S39.4 9.5 39.4 28M11.8 28C11.8 11.5 16 6.2 24 6.2S36.2 11.5 36.2 28'],
  ['brightFlat', 'M8.6 28C8.6 9.5 14 3 24 3S39.4 9.5 39.4 28H36.2C36.2 11.5 32 6.2 24 6.2S11.8 11.5 11.8 28Z'],
  ['amber', 'M5 29a19 3.6 0 1 0 38 0 19 3.6 0 1 0-38 0Z'],
];

export const BASKET_FRONT: readonly FoodShape[] = [
  ['cream', 'M6 30.5C12 33.6 36 33.6 42 30.5L39.4 43.4a3 3 0 0 1-2.9 2.4H11.5a3 3 0 0 1-2.9-2.4Z'],
  ['brightFlat', 'M7.3 36.2c9 2.4 24.4 2.4 33.4 0l-.7 3.3c-8.6 2.2-23.4 2.2-32 0Z'],
  ['lineSoft', 'M7.3 36.2c9 2.4 24.4 2.4 33.4 0M8 39.5c8.6 2.2 23.4 2.2 32 0'],
  ['lineSoft', 'M12.6 32.4l1.6 13.2M18.4 33l.8 12.7M24 33.2v12.5M29.6 33l-.8 12.7M35.4 32.4l-1.6 13.2'],
  ['bright', 'M4.8 28.6c0-.9.9-1.4 1.8-1 8 3.4 26.8 3.4 34.8 0 .9-.4 1.8.1 1.8 1v1.7c0 .7-.4 1.3-1 1.5-8.6 3.4-27.8 3.4-36.4 0-.6-.2-1-.8-1-1.5Z'],
];
