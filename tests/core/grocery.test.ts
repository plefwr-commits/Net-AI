import {
  cartRunBest,
  cartRunItems,
  cartRunPace,
  checkShoppingItems,
  formatRunTime,
  GROCERY_STORES,
  groceryQuery,
  isGroceryStore,
  storeCheckoutUrl,
  storeSearchUrl,
} from '@core/grocery.ts';
import { addShoppingItems, type ShoppingItem } from '@core/shopping.ts';

const AT = '2026-12-07T12:00:00.000Z';
let n = 0;
const list = (texts: string[], dish: string | null, base: ShoppingItem[] = []) =>
  addShoppingItems(base, texts.map((text) => ({ id: `i${++n}`, text })), dish, AT).list;

describe('Cart Run (Stage 31)', () => {
  it('searches for the thing itself, not the amount or the cut', () => {
    expect(groceryQuery('150 g chicken breast, sliced')).toBe('chicken breast');
    expect(groceryQuery('1 (15 oz) can black beans, drained and rinsed')).toBe('black beans');
    expect(groceryQuery('2 cups baby spinach')).toBe('baby spinach');
    expect(groceryQuery('1/2 cup Greek yogurt')).toBe('greek yogurt');
    expect(groceryQuery('3 large eggs')).toBe('eggs');
    expect(groceryQuery('200g salmon fillet')).toBe('salmon fillet');
    expect(groceryQuery('2 tbsp extra virgin olive oil')).toBe('olive oil');
    expect(groceryQuery('Salt and pepper to taste')).toBe('salt and pepper');
    expect(groceryQuery('a handful of fresh basil')).toBe('basil');
    expect(groceryQuery('1½ cups cooked rice')).toBe('rice');
    expect(groceryQuery('2% milk')).toBe('2% milk');
    expect(groceryQuery('Coffee')).toBe('coffee');
    expect(groceryQuery('2 x 200g steaks')).toBe('steaks');
    expect(groceryQuery('3')).toBe('3');
  });

  it('turns the list into one card per thing, aisle by aisle, skipping what is in the cart', () => {
    let items = list(['2 eggs', '150 g chicken breast, sliced', '1 cup spinach'], 'Pesto bowl');
    items = list(['3 large eggs', 'Spinach', 'Paper towels'], 'Shakshuka', items);
    items = list(['Paper towels'], null, items);
    items = checkShoppingItems(items, [items.find((i) => i.text === 'Paper towels' && i.dish === null)!.id]);
    const cards = cartRunItems(items);
    expect(cards.map((c) => [c.query, c.aisle, c.ids.length, c.dishes])).toEqual([
      ['spinach', 'produce', 2, ['Pesto bowl', 'Shakshuka']],
      ['chicken breast', 'protein', 1, ['Pesto bowl']],
      ['eggs', 'dairy', 2, ['Pesto bowl', 'Shakshuka']],
      ['paper towels', 'other', 1, ['Shakshuka']],
    ]);
    expect(checkShoppingItems(items, cards[0].ids).filter((i) => i.checked)).toHaveLength(3);
  });

  it("opens each store's own search, and its cart to check out", () => {
    expect(GROCERY_STORES).toEqual(['instacart', 'walmart', 'amazon_fresh', 'target', 'kroger']);
    expect(storeSearchUrl('walmart', 'greek yogurt')).toBe('https://www.walmart.com/search?q=greek%20yogurt');
    expect(storeSearchUrl('instacart', 'eggs & milk')).toBe('https://www.instacart.com/store/s?k=eggs%20%26%20milk');
    expect(storeSearchUrl('amazon_fresh', 'tofu')).toBe('https://www.amazon.com/s?k=tofu&i=amazonfresh');
    expect(storeSearchUrl('target', 'oats')).toBe('https://www.target.com/s?searchTerm=oats');
    expect(storeSearchUrl('kroger', 'oats')).toBe('https://www.kroger.com/search?query=oats');
    for (const store of GROCERY_STORES) expect(storeCheckoutUrl(store)).toMatch(/^https:\/\/www\./);
    expect(isGroceryStore('walmart')).toBe(true);
    expect(isGroceryStore('costco')).toBe(false);
  });

  it('times the run and keeps the best pace', () => {
    expect(formatRunTime(112_400)).toBe('1:52');
    expect(formatRunTime(725_000)).toBe('12:05');
    expect(formatRunTime(-5)).toBe('0:00');
    expect(cartRunPace(100_000, 10)).toBe(10);
    expect(cartRunPace(500, 4)).toBe(1);
    expect(cartRunPace(5000, 0)).toBeNull();
    expect(cartRunBest(null, 90_000, 10)).toEqual({ best: 9, newBest: false }); // the first sets it
    expect(cartRunBest(9, 70_000, 10)).toEqual({ best: 7, newBest: true });
    expect(cartRunBest(7, 90_000, 10)).toEqual({ best: 7, newBest: false });
    expect(cartRunBest(7, 2_000, 2)).toEqual({ best: 7, newBest: false }); // too few to count
  });
});
