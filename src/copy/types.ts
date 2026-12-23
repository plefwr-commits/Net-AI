// Stage 53: the shape another language fills in. The same keys, lists of the
// same length and functions with the same arguments as the English copy, with
// every string widened (so "Your max" can be "Tu máximo").

export type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : T extends readonly unknown[]
      ? { readonly [K in keyof T]: Widen<T[K]> }
      : T extends object
        ? { readonly [K in keyof T]: Widen<T[K]> }
        : T;

/** Some of the copy, for words laid over the rest (live.ts): any key can be missing, but a list is whole. */
export type Part<T> = T extends string | ((...args: never[]) => unknown) | readonly unknown[] ? Widen<T> : { readonly [K in keyof T]?: Part<T[K]> };
