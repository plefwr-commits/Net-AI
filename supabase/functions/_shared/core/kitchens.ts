// Stage 53: the kitchens of the world someone loves. Picked in Make it yours
// (and the last setup card), any number of them. The AI leans toward them in
// meal ideas, recipes, flips, Plan my day and the coach, and the built-in
// recipes, craving flips and eating-out places from them come first. A loved
// kitchen never rules anything out: it only changes the order.

export const KITCHENS = [
  'mexican',
  'latin',
  'caribbean',
  'italian',
  'mediterranean',
  'middle_eastern',
  'african',
  'indian',
  'chinese',
  'japanese',
  'korean',
  'southeast_asian',
  'american',
] as const;
export type Kitchen = (typeof KITCHENS)[number];

export function isKitchen(v: unknown): v is Kitchen {
  return typeof v === 'string' && (KITCHENS as readonly string[]).includes(v);
}

/** The loved kitchens as stored: known ones only, each once, in the list's order. */
export function cleanKitchens(v: unknown): Kitchen[] {
  if (!Array.isArray(v)) return [];
  return KITCHENS.filter((k) => v.includes(k));
}

/** How the AI hears each kitchen (prompts are in English; replies follow the app's language). */
const PROMPT_NAME: Record<Kitchen, string> = {
  mexican: 'Mexican',
  latin: 'Latin American (Central and South American)',
  caribbean: 'Caribbean',
  italian: 'Italian',
  mediterranean: 'Greek and Mediterranean',
  middle_eastern: 'Middle Eastern',
  african: 'African',
  indian: 'Indian and South Asian',
  chinese: 'Chinese',
  japanese: 'Japanese',
  korean: 'Korean',
  southeast_asian: 'Southeast Asian (Thai, Vietnamese, Filipino)',
  american: 'American classics',
};

/** The line added to an AI request when they picked kitchens; null when none. */
export function kitchenPromptLine(kitchens: readonly Kitchen[] | undefined): string | null {
  const loved = cleanKitchens(kitchens ?? []);
  if (loved.length === 0) return null;
  // Semicolons, since some names have "and" or commas in them.
  return `Kitchens they love: ${loved.map((k) => PROMPT_NAME[k]).join('; ')}. Lean toward dishes from these kitchens, made to fit everything above, and mix in other food now and then.`;
}

/**
 * The same items with the ones from a loved kitchen first. Stable, so the
 * order inside each group holds (a focus or taste order stays as it was).
 */
export function lovedFirst<T>(items: readonly T[], kitchensOf: (item: T) => readonly Kitchen[], loved: readonly Kitchen[]): T[] {
  if (loved.length === 0) return [...items];
  const rank = (item: T) => (kitchensOf(item).some((k) => loved.includes(k)) ? 0 : 1);
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/** Whether an item is from a loved kitchen. */
export function fromLovedKitchen(kitchens: readonly Kitchen[] | undefined, loved: readonly Kitchen[]): boolean {
  return (kitchens ?? []).some((k) => loved.includes(k));
}
