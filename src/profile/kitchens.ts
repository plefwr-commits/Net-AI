// Stage 53: the kitchens someone loves, in words, in the app's language.

import type { Kitchen } from '@core/kitchens.ts';

import { copy } from '@/copy/en-US.ts';

/** "Mexican, Korean and Italian", as the tiles name them ("Coreana e Italiana" in Spanish). */
export function kitchenList(kitchens: readonly Kitchen[]): string {
  const names = kitchens.map((k) => copy.kitchens.names[k]);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')}${copy.kitchens.andLast(names[names.length - 1])}`;
}
