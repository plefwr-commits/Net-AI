// Cart Run (Stage 31): get the shopping list delivered. Pick a delivery store,
// then go through the list one card at a time: open the item in the store's own
// search, drop it in your cart there, tap "In my cart". Pure logic: what to
// search for, how the list becomes cards, the store links and the run's pace.
// Nothing about the list goes to a server; the store sees only what's searched.

import { fold, FILLER_ES, LEAD_ES, UNITS_ES } from './es/foodWords.ts';
import { AISLES, type Aisle, type ShoppingItem } from './shopping.ts';

export const GROCERY_STORES = ['instacart', 'walmart', 'amazon_fresh', 'target', 'kroger'] as const;
export type GroceryStore = (typeof GROCERY_STORES)[number];

export function isGroceryStore(v: unknown): v is GroceryStore {
  return (GROCERY_STORES as readonly unknown[]).includes(v);
}

const q = (query: string) => encodeURIComponent(query);

/** Each store's own search, opened for one item. */
const SEARCH: Record<GroceryStore, (query: string) => string> = {
  instacart: (query) => `https://www.instacart.com/store/s?k=${q(query)}`,
  walmart: (query) => `https://www.walmart.com/search?q=${q(query)}`,
  amazon_fresh: (query) => `https://www.amazon.com/s?k=${q(query)}&i=amazonfresh`,
  target: (query) => `https://www.target.com/s?searchTerm=${q(query)}`,
  kroger: (query) => `https://www.kroger.com/search?query=${q(query)}`,
};

/** Where to check out once the cart is full. */
const CHECKOUT: Record<GroceryStore, string> = {
  instacart: 'https://www.instacart.com/store',
  walmart: 'https://www.walmart.com/cart',
  amazon_fresh: 'https://www.amazon.com/gp/cart/view.html',
  target: 'https://www.target.com/cart',
  kroger: 'https://www.kroger.com/cart',
};

export function storeSearchUrl(store: GroceryStore, query: string): string {
  return SEARCH[store](query);
}

export function storeCheckoutUrl(store: GroceryStore): string {
  return CHECKOUT[store];
}

const UNITS = new Set(
  (
    'g gram grams kg kgs oz ounce ounces lb lbs pound pounds ml l liter liters litre litres cup cups c tbsp tbsps tablespoon tablespoons tsp tsps ' +
    'teaspoon teaspoons can cans jar jars pack packs package packages pkg bag bags box boxes bunch bunches clove cloves slice slices piece pieces ' +
    'pinch pinches handful handfuls dash dashes scoop scoops stick sticks head heads fillet fillets filet filets sprig sprigs container containers ' +
    'carton cartons bottle bottles dozen pint pints quart quarts serving servings x'
  )
    .split(' ')
    .concat(UNITS_ES),
);

/** Words that say how much or how it's cut, never what to buy. */
const FILLER = new Set(
  (
    'a an of about approx fresh freshly large small medium big chopped diced sliced minced grated shredded cubed halved quartered ' +
    'peeled cooked uncooked raw boneless skinless ripe optional to taste plus more for serving finely roughly thinly lean extra virgin ' +
    'divided packed heaping level softened melted room temperature drained rinsed and/or'
  )
    .split(' ')
    .concat(FILLER_ES),
);

/** Spanish small words ("de", "una") only drop at the ends: "pechuga de pollo" keeps its "de". */
const LEAD = new Set(LEAD_ES);

const NUMBER = /^(\d+([.,]\d+)?|\d*\/\d+|\d+-\d+|[½¼¾⅓⅔⅛]|\d+[½¼¾⅓⅔⅛])$/;
const NUMBER_UNIT = /^\d+([.,]\d+)?(g|kg|oz|lb|lbs|ml|l)$/;

/**
 * What to search a store for: the thing itself, without amounts, units, how
 * it's cut or anything after a comma ("150 g chicken breast, sliced" searches
 * "chicken breast"; "1 (15 oz) can black beans" searches "black beans";
 * "5 oz de pechuga de pollo en tiras" searches "pechuga de pollo").
 */
export function groceryQuery(text: string): string {
  const head = text.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[,;(]/)[0];
  const tokens = head
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9%'&/½¼¾⅓⅔⅛.,áéíóúüñ-]/g, '').replace(/^[.,-]+|[.,-]+$/g, ''))
    .filter(Boolean);
  // Units and fillers are read without accents ("puñado", "rápido").
  const plain = (t: string) => fold(t);
  const skip = (t: string) => NUMBER.test(t) || NUMBER_UNIT.test(t) || UNITS.has(plain(t)) || FILLER.has(plain(t)) || LEAD.has(t);
  // Amounts and units only count at the start ("2 cups spinach"); fillers anywhere.
  let start = 0;
  while (start < tokens.length && skip(tokens[start])) start += 1;
  const words = tokens.slice(start).filter((t) => !FILLER.has(plain(t)) && !NUMBER.test(t));
  while (words.length > 0 && LEAD.has(words[words.length - 1])) words.pop();
  const query = words.join(' ').trim();
  return (query || head.replace(/\s+/g, ' ').trim()).slice(0, 60);
}

export interface CartRunItem {
  /** The search, also what groups the same thing for different dishes. */
  query: string;
  aisle: Aisle;
  /** The shopping list items this card ticks off. */
  ids: string[];
  /** As written, for each of them. */
  texts: string[];
  dishes: string[];
}

/** The cards for a run: what's still to get, one card per thing, aisle by aisle. */
export function cartRunItems(list: readonly ShoppingItem[]): CartRunItem[] {
  const byQuery = new Map<string, CartRunItem>();
  for (const item of list) {
    if (item.checked) continue;
    const query = groceryQuery(item.text);
    if (!query) continue;
    const card = byQuery.get(query);
    if (card) {
      card.ids.push(item.id);
      card.texts.push(item.text);
      if (item.dish && !card.dishes.includes(item.dish)) card.dishes.push(item.dish);
    } else {
      byQuery.set(query, { query, aisle: item.aisle, ids: [item.id], texts: [item.text], dishes: item.dish ? [item.dish] : [] });
    }
  }
  const cards = [...byQuery.values()];
  return AISLES.flatMap((aisle) => cards.filter((c) => c.aisle === aisle));
}

/** A run needs this many in the cart for its pace to count toward a best. */
export const CART_RUN_BEST_MIN = 3;

/** Seconds an item, rounded up to a whole second (at least 1). */
export function cartRunPace(ms: number, got: number): number | null {
  if (got <= 0) return null;
  return Math.max(Math.ceil(ms / 1000 / got), 1);
}

/** "1:52" (or "12:05"). */
export function formatRunTime(ms: number): string {
  const s = Math.max(Math.floor(ms / 1000), 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Whether this run's pace is a new best (a first counted run sets it, but isn't a "new best"). */
export function cartRunBest(prevBest: number | null, ms: number, got: number): { best: number | null; newBest: boolean } {
  const pace = cartRunPace(ms, got);
  if (pace === null || got < CART_RUN_BEST_MIN) return { best: prevBest, newBest: false };
  if (prevBest === null) return { best: pace, newBest: false };
  return pace < prevBest ? { best: pace, newBest: true } : { best: prevBest, newBest: false };
}

/** Ticks these items off the list (In my cart). */
export function checkShoppingItems(list: readonly ShoppingItem[], ids: readonly string[]): ShoppingItem[] {
  const set = new Set(ids);
  return list.map((i) => (set.has(i.id) ? { ...i, checked: true } : i));
}
