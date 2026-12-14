// What the app learns from you (Stage 21): the proteins and food styles you
// keep coming back to, your favorite meals, when you eat, where your protein
// comes from across the day, and how you like to move. Worked out on the phone
// from what's already there (the last five weeks of meals and workouts, and the
// cookbook); nothing new is stored. Suggestions use it, and "What I've learned"
// shows it.
//
// Only fixed keys (a protein, a style, an activity) ever leave the phone for
// the AI, never meal names, so nothing typed can steer a prompt.

import { toAppDay } from './days.ts';
import { fold, PROTEIN_WORDS_ES, STYLE_WORDS_ES } from './es/foodWords.ts';
import { mealProtein, type MealRecord } from './meals.ts';
import type { WorkoutActivity, WorkoutRecord } from './workouts.ts';

export const PROTEIN_KEYS = [
  'chicken', 'beef', 'turkey', 'pork', 'salmon', 'tuna', 'shrimp', 'fish', 'eggs', 'greek_yogurt', 'cottage_cheese', 'tofu', 'beans', 'protein_shake',
] as const;
export type ProteinKey = (typeof PROTEIN_KEYS)[number];

export const STYLE_KEYS = ['mexican', 'asian', 'italian', 'mediterranean', 'american', 'breakfast', 'bowls', 'salads', 'smoothies'] as const;
export type StyleKey = (typeof STYLE_KEYS)[number];

const PROTEIN_WORDS_EN: Record<ProteinKey, string[]> = {
  chicken: ['chicken'],
  beef: ['beef', 'steak', 'burger', 'meatball', 'brisket'],
  turkey: ['turkey'],
  pork: ['pork', 'ham', 'bacon', 'sausage'],
  salmon: ['salmon'],
  tuna: ['tuna'],
  shrimp: ['shrimp', 'prawn'],
  fish: ['cod', 'tilapia', 'fish', 'halibut', 'sardine'],
  eggs: ['egg', 'eggs', 'omelet', 'omelette', 'frittata', 'scramble'],
  greek_yogurt: ['greek yogurt', 'yogurt', 'skyr', 'parfait'],
  cottage_cheese: ['cottage cheese'],
  tofu: ['tofu', 'tempeh', 'edamame'],
  beans: ['bean', 'beans', 'lentil', 'lentils', 'chickpea', 'chickpeas', 'hummus'],
  protein_shake: ['protein shake', 'shake', 'protein bar', 'smoothie'],
};

const STYLE_WORDS_EN: Record<StyleKey, string[]> = {
  mexican: ['burrito', 'taco', 'tacos', 'quesadilla', 'enchilada', 'fajita', 'nachos', 'salsa', 'mexican'],
  asian: ['teriyaki', 'stir fry', 'stir-fry', 'sushi', 'ramen', 'fried rice', 'curry', 'pad thai', 'poke', 'thai', 'korean', 'bibimbap', 'pho', 'dumpling'],
  italian: ['pasta', 'pizza', 'bolognese', 'lasagna', 'spaghetti', 'risotto', 'pesto', 'parmesan', 'italian', 'flatbread'],
  mediterranean: ['greek salad', 'greek chicken', 'gyro', 'falafel', 'hummus', 'mediterranean', 'shawarma', 'tzatziki', 'pita'],
  american: ['burger', 'sandwich', 'wrap', 'bbq', 'mac and cheese', 'hot dog', 'fries', 'wings'],
  breakfast: ['oats', 'oatmeal', 'pancake', 'waffle', 'toast', 'cereal', 'granola', 'bagel', 'omelet', 'scramble'],
  bowls: ['bowl'],
  salads: ['salad'],
  smoothies: ['smoothie', 'shake'],
};

// Stage 53: meals logged in Spanish ("tacos de pollo") teach the app too.
const withSpanish = <K extends string>(en: Record<K, string[]>, es: Readonly<Record<K, readonly string[]>>) =>
  Object.fromEntries((Object.keys(en) as K[]).map((k) => [k, [...new Set([...en[k], ...es[k]])]])) as Record<K, string[]>;
const PROTEIN_WORDS = withSpanish(PROTEIN_WORDS_EN, PROTEIN_WORDS_ES);
const STYLE_WORDS = withSpanish(STYLE_WORDS_EN, STYLE_WORDS_ES);

/** Meals logged before the app knows you fully (the "How well I know you" meter). */
export const KNOW_YOU_FULL_MEALS = 60;
/** Meals before anything is learned at all. */
export const LEARN_MIN_MEALS = 5;
/** How often something must show up to count as a favorite. */
const MIN_SHARE = 0.15;
const MIN_TIMES = 3;

export interface Ranked<K> {
  key: K;
  count: number;
}

export interface Taste {
  /** Meals the app has learned from. */
  meals: number;
  /** 0 to 1: how well the app knows you. */
  known: number;
  proteins: Ranked<ProteinKey>[];
  styles: Ranked<StyleKey>[];
  /** The meals logged most (name as logged), at most three. */
  favorites: { name: string; count: number }[];
  /** Typical app-day minutes of the first meal and of the last. */
  firstMealAt: number | null;
  lastMealAt: number | null;
  /** The part of the day bringing the most protein, and its share. */
  proteinPeak: { part: 'morning' | 'midday' | 'evening'; share: number } | null;
  /** How they like to move: the activity done most, and their usual minutes. */
  move: { activity: WorkoutActivity; count: number; minutes: number } | null;
  /** The dish cooked most in Chef mode. */
  topCooked: { name: string; cooks: number } | null;
}

const has = (text: string, word: string) => new RegExp(`(^|[^a-z])${word.replace(/[-]/g, '\\-')}($|[^a-z])`).test(text);

function rank<K extends string>(meals: readonly MealRecord[], words: Record<K, string[]>): Ranked<K>[] {
  const counts = new Map<K, number>();
  for (const m of meals) {
    const text = fold(m.foodName);
    for (const key of Object.keys(words) as K[]) if (words[key].some((w) => has(text, w))) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const min = Math.max(MIN_TIMES, Math.ceil(meals.length * MIN_SHARE));
  return [...counts.entries()]
    .filter(([, n]) => n >= min)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

export function learnTaste(input: {
  meals: readonly MealRecord[];
  workouts: readonly Pick<WorkoutRecord, 'activity' | 'minutes'>[];
  cookbook: readonly { recipe: { name: string }; cooks: number }[];
  timeZone: string;
}): Taste {
  const meals = input.meals;
  const known = Math.min(1, meals.length / KNOW_YOU_FULL_MEALS);
  const empty: Taste = { meals: meals.length, known, proteins: [], styles: [], favorites: [], firstMealAt: null, lastMealAt: null, proteinPeak: null, move: null, topCooked: null };
  const topCooked = [...input.cookbook].filter((e) => e.cooks > 0).sort((a, b) => b.cooks - a.cooks)[0];
  const moveCounts = new Map<WorkoutActivity, number[]>();
  for (const w of input.workouts) moveCounts.set(w.activity, [...(moveCounts.get(w.activity) ?? []), w.minutes]);
  const [topMove] = [...moveCounts.entries()].sort((a, b) => b[1].length - a[1].length);
  const move = topMove && topMove[1].length >= 2 ? { activity: topMove[0], count: topMove[1].length, minutes: median(topMove[1]) ?? 0 } : null;
  const cooked = topCooked && topCooked.cooks >= 2 ? { name: topCooked.recipe.name, cooks: topCooked.cooks } : null;
  if (meals.length < LEARN_MIN_MEALS) return { ...empty, move, topCooked: cooked };

  // Favorites: the same name logged again and again.
  const byName = new Map<string, { name: string; count: number }>();
  for (const m of meals) {
    const k = m.foodName.trim().toLowerCase();
    const prev = byName.get(k);
    byName.set(k, { name: prev?.name ?? m.foodName.trim(), count: (prev?.count ?? 0) + 1 });
  }
  const favorites = [...byName.values()].filter((f) => f.count >= MIN_TIMES).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 3);

  // When they eat: each day's first and last meal.
  const days = new Map<string, number[]>();
  const proteinByPart = { morning: 0, midday: 0, evening: 0 };
  for (const m of meals) {
    const at = toAppDay(m.loggedAt, m.timezone || input.timeZone);
    days.set(at.date, [...(days.get(at.date) ?? []), at.minutes]);
    const part = at.minutes < 11 * 60 ? 'morning' : at.minutes < 16 * 60 ? 'midday' : 'evening';
    proteinByPart[part] += mealProtein(m);
  }
  const firsts = [...days.values()].map((t) => Math.min(...t));
  const lasts = [...days.values()].filter((t) => t.length >= 2).map((t) => Math.max(...t));
  const totalProtein = proteinByPart.morning + proteinByPart.midday + proteinByPart.evening;
  const peak = (Object.entries(proteinByPart) as ['morning' | 'midday' | 'evening', number][]).sort((a, b) => b[1] - a[1])[0];

  return {
    meals: meals.length,
    known,
    proteins: rank(meals, PROTEIN_WORDS).slice(0, 3),
    styles: rank(meals, STYLE_WORDS).slice(0, 2),
    favorites,
    firstMealAt: days.size >= 3 ? median(firsts) : null,
    lastMealAt: lasts.length >= 3 ? median(lasts) : null,
    proteinPeak: totalProtein > 0 ? { part: peak[0], share: Math.round((peak[1] / totalProtein) * 100) / 100 } : null,
    move,
    topCooked: cooked,
  };
}

/** The insights as stable keys, to tell which are new since last seen. */
export function insightKeys(t: Taste): string[] {
  return [
    ...t.proteins.map((p) => `protein:${p.key}`),
    ...t.styles.map((s) => `style:${s.key}`),
    ...t.favorites.map((f) => `favorite:${f.name.toLowerCase()}`),
    t.firstMealAt !== null ? 'times' : null,
    t.proteinPeak ? `peak:${t.proteinPeak.part}` : null,
    t.move ? `move:${t.move.activity}` : null,
    t.topCooked ? `cooked:${t.topCooked.name.toLowerCase()}` : null,
  ].filter((k): k is string => k !== null);
}

/** What the AI may be told: fixed keys only. */
export interface TasteHints {
  proteins: ProteinKey[];
  styles: StyleKey[];
  move: WorkoutActivity | null;
  moveMinutes: number | null;
}

export function tasteHints(t: Taste): TasteHints {
  return { proteins: t.proteins.map((p) => p.key), styles: t.styles.map((s) => s.key), move: t.move?.activity ?? null, moveMinutes: t.move?.minutes ?? null };
}

/** Reads hints sent by a phone, keeping only known keys. */
export function cleanTasteHints(value: unknown, activities: readonly string[]): TasteHints | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const pick = <K extends string>(list: unknown, keys: readonly K[]): K[] =>
    Array.isArray(list) ? [...new Set(list.filter((x): x is K => (keys as readonly unknown[]).includes(x)))].slice(0, 3) : [];
  const move = typeof v.move === 'string' && activities.includes(v.move) ? (v.move as WorkoutActivity) : null;
  const minutes = typeof v.moveMinutes === 'number' && Number.isFinite(v.moveMinutes) && v.moveMinutes >= 5 && v.moveMinutes <= 300 ? Math.round(v.moveMinutes) : null;
  const hints = { proteins: pick(v.proteins, PROTEIN_KEYS), styles: pick(v.styles, STYLE_KEYS), move, moveMinutes: minutes };
  return hints.proteins.length || hints.styles.length || hints.move ? hints : null;
}

const PROTEIN_PROMPT: Record<ProteinKey, string> = {
  chicken: 'chicken', beef: 'beef', turkey: 'turkey', pork: 'pork', salmon: 'salmon', tuna: 'tuna', shrimp: 'shrimp', fish: 'white fish', eggs: 'eggs',
  greek_yogurt: 'Greek yogurt', cottage_cheese: 'cottage cheese', tofu: 'tofu', beans: 'beans and lentils', protein_shake: 'protein shakes',
};
const STYLE_PROMPT: Record<StyleKey, string> = {
  mexican: 'Mexican', asian: 'Asian', italian: 'Italian', mediterranean: 'Mediterranean', american: 'classic American', breakfast: 'breakfast-style',
  bowls: 'bowls', salads: 'salads', smoothies: 'smoothies',
};

/** Food lines for meal prompts: lean toward what they love, still within their eating style. */
export function tastePromptLines(h: TasteHints | null): string[] {
  if (!h) return [];
  const lines: string[] = [];
  if (h.proteins.length) lines.push(`Proteins they log most and enjoy: ${h.proteins.map((p) => PROTEIN_PROMPT[p]).join(', ')}. Lean toward these for most ideas, with some variety.`);
  if (h.styles.length) lines.push(`Food styles they enjoy: ${h.styles.map((s) => STYLE_PROMPT[s]).join(', ')}.`);
  return lines;
}

/** Workout lines: what they usually do. */
export function tasteWorkoutLines(h: TasteHints | null): string[] {
  if (!h?.move) return [];
  return [`They usually do: ${h.move}${h.moveMinutes ? `, about ${h.moveMinutes} minutes` : ''}. One of the three can build on that.`];
}

/** Recipe text mentions a protein they love. */
export function mentionsProtein(text: string, keys: readonly ProteinKey[]): ProteinKey | null {
  const lower = fold(text);
  return keys.find((k) => PROTEIN_WORDS[k].some((w) => has(lower, w))) ?? null;
}
