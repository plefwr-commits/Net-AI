// The shopping list (Stage 18): ingredients from recipes, and anything the user
// types, sorted into store aisles so a trip goes aisle by aisle. Pure logic;
// the phone keeps the list (cook/shoppingList.ts).

export type Aisle = 'produce' | 'protein' | 'dairy' | 'grains' | 'frozen' | 'pantry' | 'other';

/** The order aisles are shown in: roughly the walk through a store. */
export const AISLES: readonly Aisle[] = ['produce', 'protein', 'dairy', 'grains', 'frozen', 'pantry', 'other'];

export interface ShoppingItem {
  id: string;
  /** As written in the recipe ("150 g chicken breast, sliced") or as typed. */
  text: string;
  aisle: Aisle;
  /** The dish it's for, or null for something typed in. */
  dish: string | null;
  checked: boolean;
  addedAt: string;
}

/** The most items kept, so a list can't grow without end. */
export const SHOPPING_MAX_ITEMS = 200;
export const SHOPPING_MAX_TEXT = 120;

const WORDS: Record<Exclude<Aisle, 'other'>, string[]> = {
  produce: [
    'apple', 'arugula', 'asparagus', 'avocado', 'banana', 'basil', 'bell pepper', 'berry', 'blackberry', 'blueberry', 'broccoli', 'brussels sprout',
    'cabbage', 'carrot', 'cauliflower', 'celery', 'cherry', 'cherry tomato', 'cilantro', 'corn on the cob', 'cucumber', 'dill', 'eggplant', 'fruit',
    'garlic', 'ginger', 'grape', 'green bean', 'green onion', 'green pepper', 'greens', 'herb', 'jalapeno', 'kale', 'kiwi', 'leek', 'lemon',
    'lettuce', 'lime', 'mango', 'melon', 'mint', 'mushroom', 'onion', 'orange', 'parsley', 'peach', 'pear', 'pineapple', 'plum', 'potato',
    'raspberry', 'red onion', 'red pepper', 'romaine', 'salad', 'scallion', 'shallot', 'spinach', 'squash', 'strawberry', 'sweet potato',
    'thyme', 'tomato', 'vegetable', 'veggie', 'watermelon', 'yellow pepper', 'zucchini', 'rosemary', 'beet', 'radish', 'snap pea', 'bok choy',
  ],
  protein: [
    'bacon', 'beef', 'chicken', 'cod', 'fish', 'ground beef', 'ground turkey', 'ham', 'lamb', 'pork', 'prawn', 'salmon', 'sausage', 'seitan',
    'shrimp', 'sirloin', 'steak', 'tempeh', 'tilapia', 'tofu', 'tuna', 'turkey', 'chicken breast', 'chicken thigh', 'deli turkey', 'jerky',
  ],
  dairy: [
    'butter', 'cheddar', 'cheese', 'cottage cheese', 'cream', 'cream cheese', 'egg', 'feta', 'greek yogurt', 'half and half', 'kefir', 'milk',
    'mozzarella', 'parmesan', 'ricotta', 'skyr', 'sour cream', 'yogurt', 'egg white', 'string cheese', 'goat cheese', 'swiss',
  ],
  grains: [
    'bagel', 'bread', 'bun', 'cereal', 'couscous', 'cracker', 'english muffin', 'flatbread', 'granola', 'naan', 'noodle', 'oat', 'oatmeal',
    'pasta', 'pita', 'quinoa', 'rice', 'rice cake', 'roll', 'sourdough', 'spaghetti', 'tortilla', 'wrap', 'rolled oat', 'egg noodle', 'penne',
    'farro', 'barley', 'toast',
  ],
  frozen: ['ice cream', 'frozen', 'edamame', 'popsicle'],
  pantry: [
    'almond', 'almond butter', 'baking powder', 'baking soda', 'bean', 'black bean', 'black pepper', 'broth', 'canned', 'chia', 'chickpea',
    'chili flake', 'chocolate', 'cinnamon', 'cocoa', 'coconut milk', 'cumin', 'flax', 'flour', 'honey', 'hot sauce', 'jam', 'ketchup',
    'lentil', 'maple syrup', 'mayo', 'mayonnaise', 'mustard', 'nut', 'oil', 'olive oil', 'oregano', 'paprika', 'peanut', 'peanut butter',
    'pepper', 'pesto', 'powder', 'protein powder', 'red pepper flake', 'salsa', 'salt', 'sauce', 'seed', 'sesame', 'soy sauce', 'spice',
    'sriracha', 'stock', 'sugar', 'syrup', 'tahini', 'teriyaki', 'vanilla', 'vinegar', 'walnut', 'cashew', 'pecan', 'raisin', 'seasoning',
    'garlic powder', 'onion powder', 'chicken broth', 'beef broth', 'vegetable broth', 'chicken stock', 'tomato paste', 'tomato sauce',
    'marinara', 'coconut', 'dressing', 'hummus', 'nutritional yeast', 'pickle', 'olive', 'caper', 'coffee', 'tea',
  ],
};

const PHRASES = new Map<string, Aisle>();
for (const aisle of Object.keys(WORDS) as (keyof typeof WORDS)[]) for (const w of WORDS[aisle]) PHRASES.set(w, aisle);
const VOCAB = new Set([...PHRASES.keys()].flatMap((p) => p.split(' ')));
const LONGEST = Math.max(...[...PHRASES.keys()].map((p) => p.split(' ').length));

/** A word in the form the aisle list uses ("berries" -> "berry", "tomatoes" -> "tomato"). */
function singular(word: string): string {
  if (VOCAB.has(word)) return word;
  const tries = [word.endsWith('ies') ? word.slice(0, -3) + 'y' : null, word.endsWith('es') ? word.slice(0, -2) : null, word.endsWith('s') ? word.slice(0, -1) : null];
  return tries.find((t): t is string => t !== null && VOCAB.has(t)) ?? word;
}

/**
 * Which aisle an ingredient lives in. Reads the part before any comma, without
 * brackets ("150 g chicken breast, sliced" reads "150 g chicken breast"), and
 * the last aisle word wins, since that's usually the thing itself ("chicken
 * broth" is broth, "Greek yogurt" is yogurt); a longer phrase beats a shorter
 * one ending at the same word ("peanut butter" is pantry, not dairy). Anything
 * frozen is frozen.
 */
export function aisleOf(text: string): Aisle {
  const head = text.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[,(]/)[0];
  const words = (head.match(/[a-z]+/g) ?? []).map(singular);
  if (words.includes('frozen')) return 'frozen';
  let best: { end: number; len: number; aisle: Aisle } | null = null;
  for (let end = 0; end < words.length; end++) {
    for (let len = 1; len <= Math.min(LONGEST, end + 1); len++) {
      const aisle = PHRASES.get(words.slice(end - len + 1, end + 1).join(' '));
      if (aisle && (!best || end > best.end || (end === best.end && len > best.len))) best = { end, len, aisle };
    }
  }
  return best?.aisle ?? 'other';
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Adds items to the list (newest last), skipping any already there to get for
 * the same dish, and blank ones. Returns the new list and how many were added.
 */
export function addShoppingItems(
  list: readonly ShoppingItem[],
  entries: readonly { id: string; text: string }[],
  dish: string | null,
  at: string,
): { list: ShoppingItem[]; added: number } {
  const next = [...list];
  let added = 0;
  for (const { id, text } of entries) {
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, SHOPPING_MAX_TEXT);
    if (!clean || next.length >= SHOPPING_MAX_ITEMS) continue;
    if (next.some((i) => !i.checked && i.dish === dish && same(i.text, clean))) continue;
    next.push({ id, text: clean, aisle: aisleOf(clean), dish, checked: false, addedAt: at });
    added += 1;
  }
  return { list: next, added };
}

export function toggleShoppingItem(list: readonly ShoppingItem[], id: string): ShoppingItem[] {
  return list.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i));
}

export function removeShoppingItem(list: readonly ShoppingItem[], id: string): ShoppingItem[] {
  return list.filter((i) => i.id !== id);
}

/** "Clear the cart": everything checked off goes. */
export function clearCheckedItems(list: readonly ShoppingItem[]): ShoppingItem[] {
  return list.filter((i) => !i.checked);
}

/** Items still to get, by aisle in store order (empty aisles left out). */
export function shoppingByAisle(list: readonly ShoppingItem[]): { aisle: Aisle; items: ShoppingItem[] }[] {
  return AISLES.map((aisle) => ({ aisle, items: list.filter((i) => !i.checked && i.aisle === aisle) })).filter((g) => g.items.length > 0);
}

/** The list as plain text to share: aisle by aisle, then what's in the cart. */
export function shoppingText(list: readonly ShoppingItem[], labels: Record<Aisle, string>, title: string): string {
  const lines = [title];
  for (const { aisle, items } of shoppingByAisle(list)) {
    lines.push('', labels[aisle]);
    for (const i of items) lines.push(`- ${i.text}`);
  }
  return lines.join('\n');
}

/** Reads a stored list, dropping anything that isn't an item. */
export function parseShoppingList(value: unknown): ShoppingItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v): ShoppingItem[] => {
    if (!v || typeof v !== 'object') return [];
    const i = v as Record<string, unknown>;
    if (typeof i.id !== 'string' || typeof i.text !== 'string' || !i.text.trim()) return [];
    const aisle = AISLES.includes(i.aisle as Aisle) ? (i.aisle as Aisle) : aisleOf(i.text);
    return [{ id: i.id, text: i.text, aisle, dish: typeof i.dish === 'string' ? i.dish : null, checked: i.checked === true, addedAt: typeof i.addedAt === 'string' ? i.addedAt : '' }];
  }).slice(0, SHOPPING_MAX_ITEMS);
}
