// Stage 53: the language the built-in content shows in (Cook this recipes,
// craving flips, eating-out picks, plants, workout ideas, the coach's foods).
// The phone sets it along with the app's language. The server never shows
// built-in content, so there it stays English.
//
// The content is written in English with a Spanish dictionary beside it. Items
// read live in the content language, while anything that matches words
// (diets, kosher and halal, foods they love or leave out) reads the English the
// item was written in, through english(), plus the Spanish where it helps.

export type ContentLanguage = 'en' | 'es';

/** English line -> Spanish line. */
export type Dictionary = Readonly<Record<string, string>>;

let current: ContentLanguage = 'en';

export function contentLanguage(): ContentLanguage {
  return current;
}

export function setContentLanguage(language: ContentLanguage): void {
  current = language;
}

/** One English line in the content language (English when there's no translation). */
export function inContentLanguage(text: string, dictionary: Dictionary): string {
  return current === 'es' ? (dictionary[text] ?? text) : text;
}

/** One English line in Spanish (or as is when there's no translation), whatever the content language. */
export function inSpanish(text: string, dictionary: Dictionary): string {
  return dictionary[text] ?? text;
}

const sources = new WeakMap<object, object>();
const spanishLists = new WeakMap<readonly string[], readonly string[]>();

const isPlain = (v: unknown): v is object =>
  v !== null && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype);

/**
 * The item as it reads now: the named fields (a line, or a list of lines, at
 * any depth) in the content language, everything else as written. The same
 * item and list come back each time, so screens don't see a change that
 * isn't one.
 */
export function speaking<T extends object>(item: T, fields: ReadonlySet<string>, dictionary: Dictionary): T {
  const wrapped = new WeakMap<object, object>();
  const wrap = <V extends object>(target: V): V => {
    const known = wrapped.get(target);
    if (known) return known as V;
    const proxy = new Proxy(target, {
      get(t, prop, receiver) {
        const value: unknown = Reflect.get(t, prop, receiver);
        if (typeof prop === 'string' && fields.has(prop)) {
          if (typeof value === 'string') return inContentLanguage(value, dictionary);
          if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
            if (current !== 'es') return value;
            let spanish = spanishLists.get(value);
            if (!spanish) {
              spanish = value.map((v: string) => inSpanish(v, dictionary));
              spanishLists.set(value, spanish);
            }
            return spanish;
          }
        }
        return isPlain(value) ? wrap(value) : value;
      },
    });
    wrapped.set(target, proxy);
    sources.set(proxy, target);
    return proxy;
  };
  return wrap(item);
}

/** The English an item was written in, for matching words (the item itself when it isn't built in). */
export function english<T extends object>(item: T): T {
  return (sources.get(item) as T | undefined) ?? item;
}
