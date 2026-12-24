// Stage 11: what makes the app yours. A first name (for greetings, never sent to
// the AI), what matters most (focus), and how you eat (a diet and what you
// avoid). Recipes and AI suggestions follow the eating style; the focus orders
// what Home and the Health hub put first.

import { type Kitchen, kitchenPromptLine } from './kitchens.ts';

export const FOCUSES = ['energy', 'strength', 'health', 'confidence', 'performance'] as const;
export type Focus = (typeof FOCUSES)[number];

/** From most to least inclusive of what's on the plate. */
export const DIETS = ['any', 'pescatarian', 'vegetarian', 'vegan'] as const;
export type Diet = (typeof DIETS)[number];

export const AVOIDS = ['dairy', 'gluten', 'nuts', 'eggs', 'fish', 'shellfish', 'soy'] as const;
export type Avoid = (typeof AVOIDS)[number];

/**
 * Stage 24: more ways people eat, on top of the diet: religious practice
 * (kosher, halal), eating patterns (keto, low carb, paleo, Mediterranean) and
 * meats they skip. Any number can be on.
 */
export const PRACTICES = ['kosher', 'halal', 'keto', 'low_carb', 'paleo', 'mediterranean', 'no_pork', 'no_beef', 'no_red_meat'] as const;
export type Practice = (typeof PRACTICES)[number];

export function cleanPractices(v: unknown): Practice[] {
  if (!Array.isArray(v)) return [];
  return PRACTICES.filter((p) => v.includes(p));
}

const WORDS = {
  pork: ['pork', 'bacon', 'ham', 'prosciutto', 'pepperoni', 'chorizo', 'salami', 'sausage', 'pancetta', 'lard'],
  shellfish: ['shrimp', 'prawn', 'crab', 'lobster', 'clam', 'mussel', 'oyster', 'scallop', 'shellfish'],
  beef: ['beef', 'steak', 'brisket', 'burger', 'meatball', 'sirloin', 'veal'],
  lamb: ['lamb', 'mutton', 'goat'],
  poultry: ['chicken', 'turkey', 'duck'],
  dairy: ['cheese', 'milk', 'yogurt', 'butter', 'cream', 'mozzarella', 'parmesan', 'cheddar', 'feta', 'ricotta', 'whey', 'skyr', 'kefir', 'ghee'],
  alcohol: ['wine', 'beer', 'rum', 'vodka', 'whiskey', 'bourbon', 'sake', 'mirin', 'liqueur'],
  carbs: [
    'rice', 'pasta', 'bread', 'toast', 'tortilla', 'wrap', 'oat', 'oats', 'oatmeal', 'granola', 'noodle', 'noodles', 'potato', 'potatoes', 'bagel', 'flatbread',
    'pita', 'naan', 'quinoa', 'couscous', 'cereal', 'pancake', 'pancakes', 'waffle', 'cracker', 'bun', 'sugar', 'honey', 'maple', 'banana', 'jam', 'corn',
  ],
  starchyName: ['rice', 'pasta', 'bread', 'toast', 'wrap', 'tortilla', 'pancakes', 'oats', 'oatmeal', 'noodles', 'potato', 'bagel', 'pizza', 'flatbread', 'burrito', 'sandwich'],
  legumes: ['bean', 'beans', 'lentil', 'lentils', 'chickpea', 'chickpeas', 'peanut', 'tofu', 'tempeh', 'edamame', 'soy', 'hummus'],
} as const;

const mentions = (text: string, words: readonly string[]) => words.some((w) => new RegExp(`(^|[^a-z])${w}($|[^a-z])`).test(text));

/**
 * Whether a built-in recipe or flip fits the practices, read from its name and
 * ingredients. Kosher: no pork or shellfish, and never meat with dairy.
 * Halal: no pork or alcohol. Keto: no starches or sugars. Low carb: no
 * starchy staple in the dish's name. Paleo: no grains, legumes or dairy.
 * Mediterranean is a leaning (for the AI), so it never rules a dish out.
 */
export function suitsPractices(name: string, ingredients: readonly string[], practices: readonly Practice[]): boolean {
  if (practices.length === 0) return true;
  const all = `${name} ${ingredients.join(' ')}`.toLowerCase();
  const title = name.toLowerCase();
  const meat = mentions(all, WORDS.pork) || mentions(all, WORDS.beef) || mentions(all, WORDS.lamb) || mentions(all, WORDS.poultry);
  return practices.every((p) => {
    switch (p) {
      case 'kosher':
        return !mentions(all, WORDS.pork) && !mentions(all, WORDS.shellfish) && !(meat && mentions(all, WORDS.dairy));
      case 'halal':
        return !mentions(all, WORDS.pork) && !mentions(all, WORDS.alcohol);
      case 'keto':
        return !mentions(all, WORDS.carbs);
      case 'low_carb':
        return !mentions(title, WORDS.starchyName);
      case 'paleo':
        return !mentions(all, WORDS.carbs) && !mentions(all, WORDS.legumes) && !mentions(all, WORDS.dairy);
      case 'mediterranean':
        return true;
      case 'no_pork':
        return !mentions(all, WORDS.pork);
      case 'no_beef':
        return !mentions(all, WORDS.beef);
      case 'no_red_meat':
        return !mentions(all, WORDS.pork) && !mentions(all, WORDS.beef) && !mentions(all, WORDS.lamb);
    }
  });
}

const PRACTICE_PROMPT: Record<Practice, string> = {
  kosher: 'They keep kosher: no pork or shellfish, never meat and dairy in the same dish, and kosher meat only.',
  halal: 'They eat halal: no pork, no alcohol (not even in cooking), and halal meat only.',
  keto: 'They eat keto: very low carb (no bread, rice, pasta, potatoes, grains, sugar or sweet fruit), with protein and healthy fats.',
  low_carb: 'They eat low carb: go easy on bread, rice, pasta, potatoes and sugar.',
  paleo: 'They eat paleo: no grains, legumes, dairy or added sugar.',
  mediterranean: 'They love Mediterranean eating: fish, olive oil, vegetables, legumes and whole grains.',
  no_pork: 'They never eat pork.',
  no_beef: 'They never eat beef.',
  no_red_meat: 'They never eat red meat (no beef, pork or lamb).',
};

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
  /** Stage 24: kosher, halal, keto and the rest. */
  practices?: readonly Practice[];
  /** Stage 53: the kitchens of the world they love (a leaning, never a rule). */
  kitchens?: readonly Kitchen[];
  /** Better help 3: pregnant or breastfeeding, from their plan. */
  expecting?: boolean;
}

/** US food safety advice for pregnancy, for anything that suggests food. */
export const EXPECTING_PROMPT =
  'They are pregnant or breastfeeding. Only suggest food that is safe in pregnancy: no raw or undercooked meat, fish, shellfish or eggs, no sushi with raw fish, poke or ceviche, no cold deli meat, cold smoked fish or refrigerated pate, no raw sprouts, no unpasteurized milk, juice or cheese, no queso fresco unless it is heated, no high-mercury fish, no liver and no alcohol.';

/** Lines added to an AI request so its food suggestions follow the eating style. */
export function eatingPromptLines(style: EatingStyle | null | undefined): string[] {
  if (!style) return [];
  const lines: string[] = [];
  if (style.diet !== 'any') lines.push(`They eat ${style.diet}: every suggestion must be ${style.diet}.`);
  if (style.avoid.length > 0) lines.push(`Never include: ${style.avoid.join(', ')}.`);
  for (const p of style.practices ?? []) lines.push(PRACTICE_PROMPT[p]);
  const kitchens = kitchenPromptLine(style.kitchens);
  if (kitchens) lines.push(kitchens);
  if (style.focus) lines.push(`What matters most to them: ${style.focus}.`);
  if (style.expecting) lines.push(EXPECTING_PROMPT);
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
