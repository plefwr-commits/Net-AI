// The bowl what's gathered for a dish drops into, on the food drawings' own 48 by
// 48 grid and in their paints. Its inside and its front are drawn apart, so the
// food can stand in between. And small things for whatever has no drawing of its
// own: a leaf, something round off the market, a roll, a block, a bottle, a jar.

import type { FoodShape } from './foodArt.ts';

export const BOWL_BACK: readonly FoodShape[] = [['amber', 'M3.4 25.6a20.6 4.2 0 1 0 41.2 0 20.6 4.2 0 1 0-41.2 0Z']];

export const BOWL_FRONT: readonly FoodShape[] = [
  ['amber', 'M16.8 42.6h14.4l1.2 3.2H15.6Z'],
  ['marble', 'M4.4 27.2C9 31 39 31 43.6 27.2 43 36.4 36.4 42.8 29.6 43.6H18.4C11.6 42.8 5 36.4 4.4 27.2Z'],
  ['brightFlat', 'M7.4 34.9c8.4 2.9 24.8 2.9 33.2 0l-1.1 2.3c-8.2 2.4-22.8 2.4-31 0Z'],
  ['lineSoft', 'M9.8 31.6c.5 1.5 1.1 2.9 1.9 4.1'],
  ['bright', 'M3.2 25.4c0-.9.9-1.4 1.8-1 8.2 3.6 29.8 3.6 38 0 .9-.4 1.8.1 1.8 1v1.4c0 .7-.4 1.3-1 1.5-8.8 3.6-30.8 3.6-39.6 0-.6-.2-1-.8-1-1.5Z'],
];

export type Filler = 'leaf' | 'round' | 'roll' | 'block' | 'bottle' | 'jar';

export const FILLER: Record<Filler, readonly FoodShape[]> = {
  leaf: [
    ['bright', 'M24 44C10.6 38 8.4 21.6 24 4c15.6 17.6 13.4 34 0 40Z'],
    ['line', 'M24 44V15M24 34.6l-6.6-5.4M24 34.6l6.6-5.4M24 26l-5-4.2M24 26l5-4.2'],
  ],
  round: [
    ['bright', 'M24 14.6C19.6 10.8 6.4 11 6.4 26.2 6.4 37 14 43.6 24 43.6S41.6 37 41.6 26.2C41.6 11 28.4 10.8 24 14.6Z'],
    ['creamFlat', 'M12.2 20.6c1.2-2.4 3-3.6 5.4-4 1.2-.2 1.6 1.4.5 1.8-1.8.7-3 1.8-3.8 3.6-.5 1.2-2.7-.1-2.1-1.4Z'],
    ['amber', 'M24 15.4c-3-2.8-7-3-10.2-.6 3 2.6 7 3.2 10.2.6 3.2 2.6 7.2 2 10.2-.6-3.2-2.4-7.2-2.2-10.2.6Z'],
    ['line', 'M24 15.4c0-4 .8-6.8 3.2-9.2'],
  ],
  roll: [
    ['bright', 'M4.6 31.4C4.6 19.4 12.6 12.4 24 12.4s19.4 7 19.4 19c0 4-2.6 6.2-6.2 6.2H10.8c-3.6 0-6.2-2.2-6.2-6.2Z'],
    ['creamFlat', 'M9.4 27.4c.8-4 3-6.8 6.6-8.6 1.1-.5 1.9 1 .9 1.7-2.8 2-4.4 4.2-5 7.3-.3 1.4-2.8 1-2.5-.4Z'],
    ['line', 'M20.4 18.2l3.4 5.4M27 17.6l3.4 5.4M33.6 19.8l2.6 4.2'],
  ],
  block: [
    ['cream', 'M5.4 19.6 25.6 11l17 5.8-20.2 9.4Z'],
    ['marble', 'M5.4 19.6l17 6.6v15.2l-17-6.8Z'],
    ['bright', 'M22.4 26.2l20.2-9.4v14.8l-20.2 9.8Z'],
  ],
  bottle: [
    ['amber', 'M20.4 3h7.2a1.2 1.2 0 0 1 1.2 1.2v5h-9.6v-5A1.2 1.2 0 0 1 20.4 3Z'],
    ['bright', 'M20.2 9.2h7.6v5.6c0 3 6 4.6 6 9.6v17.2a3 3 0 0 1-3 3H17.2a3 3 0 0 1-3-3V24.4c0-5 6-6.6 6-9.6Z'],
    ['cream', 'M14.2 26.4h19.6v10H14.2Z'],
    ['line', 'M19 31.4h10'],
  ],
  jar: [
    ['amber', 'M14.6 5h18.8a1.6 1.6 0 0 1 1.6 1.6v6H13v-6A1.6 1.6 0 0 1 14.6 5Z'],
    ['cream', 'M13.6 12.6h20.8l1.6 5v23.6a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V17.6Z'],
    ['brightFlat', 'M13.4 27.4c3.6-1.6 7 1.4 10.6 0s7-1.4 10.6 0v13.4a2 2 0 0 1-2 2H15.4a2 2 0 0 1-2-2Z'],
    ['line', 'M18.6 8.8h.1M24 8.8h.1M29.4 8.8h.1'],
  ],
};
