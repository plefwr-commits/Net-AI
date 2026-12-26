// The lines of the small faces for how someone feels, 1 (rough) to 5 (great).

import type { FeelLevel } from '@core/feelGood.ts';

/** The grid every face is drawn on. */
export const FACE_GRID = 48;

/** The mouth, from a small frown to a wide smile. */
export const FACE_MOUTH: Record<FeelLevel, string> = {
  1: 'M17 34c2-4 12-4 14 0',
  2: 'M18 33c3-2.2 9-2.2 12 0',
  3: 'M18 32h12',
  4: 'M17 30c3 4.5 11 4.5 14 0',
  5: 'M15 28.5c2.5 8.5 15.5 8.5 18 0z',
};

/** Tired lids at the low end, open eyes in the middle, smiling ones at the top. */
export const FACE_EYES: Record<FeelLevel, string> = {
  1: 'M14.5 21c1.5 1.8 4 1.8 5.5 0M28 21c1.5 1.8 4 1.8 5.5 0',
  2: 'M17.5 19.500v3M30.5 19.500v3',
  3: 'M17.5 18.500v4M30.5 18.500v4',
  4: 'M17.5 18.500v4M30.5 18.500v4',
  5: 'M14.5 21.500c1.5-2.8 4-2.8 5.5 0M28 21.500c1.5-2.8 4-2.8 5.5 0',
};
