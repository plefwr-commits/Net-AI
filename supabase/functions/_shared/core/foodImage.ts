// Stage 16: AI pictures of the food. One picture per dish, named by the dish
// (so "Chicken pesto flatbread pizza" is drawn once and shared by everyone who
// sees it), stored in the public food-images bucket. Only the dish's name is
// ever sent to the image model: nothing about the person.

export const FOOD_IMAGE_BUCKET = 'food-images';
/** Bumped if the picture style ever changes, so every dish is drawn again. */
export const FOOD_IMAGE_VERSION = 'v1';

/** New pictures drawn per user per day, and for everyone together per day. */
export const FOOD_IMAGE_LIMITS = { perUserPerDay: 30, perDay: 400 } as const;

const NAME_MAX = 80;

/** A dish name fit to draw: trimmed, one space between words, letters, numbers and plain punctuation only. */
export function cleanDishName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  if (name.length < 2 || !/^[\p{L}\p{N} ,.'’&()\-+/]+$/u.test(name)) return null;
  return name;
}

/** The picture's file name: "chicken-pesto-flatbread-pizza" (accents dropped, lower case). */
export function foodImageSlug(name: string): string | null {
  const slug = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, NAME_MAX)
    .replace(/-+$/g, '');
  return slug.length >= 2 ? slug : null;
}

export function foodImagePath(slug: string): string {
  return `${FOOD_IMAGE_VERSION}/${slug}.webp`;
}

/** The picture's public address in a Supabase project. */
export function foodImageUrl(supabaseUrl: string, slug: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${FOOD_IMAGE_BUCKET}/${foodImagePath(slug)}`;
}

/** What the image model is asked for: the dish, styled the same way every time. */
export function foodImagePrompt(name: string): string {
  return [
    `A delicious, appetizing food photograph of ${name}, freshly made and beautifully plated.`,
    'Three-quarter overhead view, soft natural daylight, shallow depth of field, vibrant true-to-life colors,',
    'on a simple ceramic plate or bowl on a light wooden table, clean modern food styling.',
    'No text, no labels, no logos, no people, no hands.',
  ].join(' ');
}
