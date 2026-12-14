// Stage 53: which language Claude writes in. The phone sends `lang` with every
// AI request; anything but Spanish is English. JSON keys and the fixed values a
// schema lists (kinds, slots, activities) stay in English either way, so the
// app reads the answer the same in both languages.

export const AI_LANGUAGES = ['en', 'es'] as const;
export type AiLanguage = (typeof AI_LANGUAGES)[number];

export function aiLanguage(raw: unknown): AiLanguage {
  return raw === 'es' ? 'es' : 'en';
}

/** Added to the system prompt for a Spanish answer. */
export const SPANISH_RULES = [
  'LANGUAGE: Write every word the person will read in Spanish: neutral Latin American Spanish as spoken in the US and Mexico, using tú. This replaces the US English rule above.',
  'Use these everyday words: jugo (not zumo), papas (not patatas), frijoles (not judías), durazno (not melocotón), ejotes (not judías verdes), cacahuates, elote.',
  'Dish and food names are in Spanish too, unless the dish is best known by its own name (ramen, pad thai, shawarma). Brand names stay as they are.',
  'Measures stay the US ones, written in Spanish: taza, cda (tablespoon), cdta (teaspoon), oz, lb, g. Numbers use a period for decimals.',
  'Keep every JSON key, and every value the schema lists as a fixed choice, exactly as given in English.',
  'Never write "sin culpa", "trampa" or "comida mala", never judge food, and never suggest saltarse una comida or comer menos.',
  'No emoji. No em dashes.',
].join('\n');

export function withLanguage(system: string, lang: AiLanguage | undefined): string {
  return lang === 'es' ? `${system}\n\n${SPANISH_RULES}` : system;
}
