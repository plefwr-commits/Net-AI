// Stage 11: what makes the app yours. A first name (for greetings, never sent to
// the AI), what matters most (focus), and how you eat (a diet and what you
// avoid). Recipes and AI suggestions follow the eating style; the focus orders
// what Home and the Health hub put first.

export const FOCUSES = ['energy', 'strength', 'health', 'confidence', 'performance'] as const;
export type Focus = (typeof FOCUSES)[number];

/** From most to least inclusive of what's on the plate. */
export const DIETS = ['any', 'pescatarian', 'vegetarian', 'vegan'] as const;
export type Diet = (typeof DIETS)[number];

export const AVOIDS = ['dairy', 'gluten', 'nuts', 'eggs', 'fish', 'shellfish', 'soy'] as const;
export type Avoid = (typeof AVOIDS)[number];

export const NAME_MAX = 40;

export function isFocus(v: unknown): v is Focus {
  return typeof v === 'string' && (FOCUSES as readonly string[]).includes(v);
}

export function isDiet(v: unknown): v is Diet {
  return typeof v === 'string' && (DIETS as readonly string[]).includes(v);
}

export function cleanAvoids(v: unknown): Avoid[] {
  if (!Array.isArray(v)) return [];
  return AVOIDS.filter((a) => v.includes(a));
}

/** A first name as typed: trimmed, inner spaces collapsed, at most 40 characters; null when empty. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const name = v.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX).trim();
  return name === '' ? null : name;
}

/** A dish suits a diet when the dish's own diet is the same or stricter. */
export function suitsDiet(dish: Diet, user: Diet): boolean {
  return DIETS.indexOf(dish) >= DIETS.indexOf(user);
}

export interface EatingStyle {
  diet: Diet;
  avoid: readonly Avoid[];
  focus?: Focus | null;
}

/** Lines added to an AI request so its food suggestions follow the eating style. */
export function eatingPromptLines(style: EatingStyle | null | undefined): string[] {
  if (!style) return [];
  const lines: string[] = [];
  if (style.diet !== 'any') lines.push(`They eat ${style.diet}: every suggestion must be ${style.diet}.`);
  if (style.avoid.length > 0) lines.push(`Never include: ${style.avoid.join(', ')}.`);
  if (style.focus) lines.push(`What matters most to them: ${style.focus}.`);
  return lines;
}

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/** From app-day minutes (they run past 1440 until 2am). */
export function partOfDay(appMinutes: number): PartOfDay {
  const hour = Math.floor((appMinutes % 1440) / 60);
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

/** A celebration title with the name: "New personal best!" becomes "New personal best, Sam!". */
export function withName(title: string, name: string | null | undefined): string {
  if (!name) return title;
  return `${title.replace(/[.!]+$/, '')}, ${name}!`;
}
