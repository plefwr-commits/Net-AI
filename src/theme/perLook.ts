// Values made from colors, for the app's two looks (tokens.ts): worked out once
// for each look that's worn, the first time it's needed, and always read for
// the one worn now. Relative imports only, and nothing from React Native: the
// widget's first look is built from this too (widget/widgetShape.ts).

import { type Look, wornLook } from './tokens.ts';

/** A list, a set, anything made from colors. Call what this gives back to read it. */
export function perLook<T>(make: () => T): () => T {
  const made: Partial<Record<Look, { value: T }>> = {};
  return () => (made[wornLook()] ??= { value: make() }).value;
}

/** A map of colors, read key by key like any other object. */
export function colorMap<T extends object>(make: () => T): T {
  const now = perLook(make);
  const out = {} as T;
  for (const key of Object.keys(now()) as (keyof T)[]) Object.defineProperty(out, key, { enumerable: true, get: () => now()[key] });
  return out;
}
