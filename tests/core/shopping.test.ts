import {
  addShoppingItems,
  type Aisle,
  aisleOf,
  clearCheckedItems,
  parseShoppingList,
  removeShoppingItem,
  SHOPPING_MAX_ITEMS,
  shoppingByAisle,
  shoppingText,
  toggleShoppingItem,
} from '@core/shopping.ts';

describe('which aisle an ingredient is in', () => {
  const cases: [string, Aisle][] = [
    ['150 g chicken breast, sliced', 'protein'],
    ['1 cup cooked jasmine rice', 'grains'],
    ['1 cup broccoli florets', 'produce'],
    ['2 tbsp teriyaki sauce', 'pantry'],
    ['1 cup (245 g) nonfat Greek yogurt', 'dairy'],
    ['1/2 cup mixed berries', 'produce'],
    ['2 small flatbreads', 'grains'],
    ['1/2 cup shredded mozzarella', 'dairy'],
    ['2 cups low-sodium chicken broth', 'pantry'], // broth, not chicken
    ['2 tbsp peanut butter', 'pantry'], // not dairy
    ['1 cup unsweetened almond milk', 'dairy'],
    ['2 frozen bananas, sliced', 'frozen'],
    ['1 pint vanilla ice cream', 'frozen'],
    ['1 red bell pepper, diced', 'produce'],
    ['Salt and pepper', 'pantry'],
    ['1/4 tsp red pepper flakes', 'pantry'],
    ['1 can black beans, rinsed', 'pantry'],
    ['2 cups green beans', 'produce'],
    ['3 large eggs', 'dairy'],
    ['4 oz egg noodles', 'grains'],
    ['1 cup cherry tomatoes, halved', 'produce'],
    ['2 tbsp cream cheese', 'dairy'],
    ['1 scoop vanilla protein powder', 'pantry'],
    ['200 g extra-firm tofu, cubed', 'protein'],
    ['2 tortillas', 'grains'],
    ['Paper towels', 'other'],
  ];
  it.each(cases)('%s is %s', (text, aisle) => {
    expect(aisleOf(text)).toBe(aisle);
  });
});

describe('the list', () => {
  let n = 0;
  const ids = (...texts: string[]) => texts.map((text) => ({ id: `i${++n}`, text }));
  const AT = '2026-12-02T18:00:00.000Z';

  it('adds what a recipe needs, skipping blanks and what is already there for that dish', () => {
    const first = addShoppingItems([], ids('2 eggs', '  1 cup   spinach ', ''), 'Spinach omelet', AT);
    expect(first.added).toBe(2);
    expect(first.list.map((i) => [i.text, i.aisle, i.dish, i.checked])).toEqual([
      ['2 eggs', 'dairy', 'Spinach omelet', false],
      ['1 cup spinach', 'produce', 'Spinach omelet', false],
    ]);
    const again = addShoppingItems(first.list, ids('2 Eggs', '1 cup spinach'), 'Spinach omelet', AT);
    expect(again.added).toBe(0);
    const other = addShoppingItems(first.list, ids('2 eggs'), 'Egg bites', AT); // another dish needs its own
    expect(other.added).toBe(1);
  });

  it('adds it again once the first is in the cart', () => {
    const { list } = addShoppingItems([], ids('Coffee'), null, AT);
    const checked = toggleShoppingItem(list, list[0].id);
    expect(addShoppingItems(checked, ids('coffee'), null, AT).added).toBe(1);
  });

  it('stops at the most items kept', () => {
    const many = Array.from({ length: SHOPPING_MAX_ITEMS + 5 }, (_, i) => `item ${i}`);
    const { list, added } = addShoppingItems([], ids(...many), null, AT);
    expect(added).toBe(SHOPPING_MAX_ITEMS);
    expect(list).toHaveLength(SHOPPING_MAX_ITEMS);
  });

  it('ticks, removes and clears the cart', () => {
    const { list } = addShoppingItems([], ids('2 eggs', 'Rice', 'Coffee'), null, AT);
    const ticked = toggleShoppingItem(toggleShoppingItem(list, list[0].id), list[2].id);
    expect(ticked.map((i) => i.checked)).toEqual([true, false, true]);
    expect(toggleShoppingItem(ticked, list[0].id)[0].checked).toBe(false);
    expect(removeShoppingItem(ticked, list[1].id).map((i) => i.text)).toEqual(['2 eggs', 'Coffee']);
    expect(clearCheckedItems(ticked).map((i) => i.text)).toEqual(['Rice']);
  });

  it('groups what is still to get by aisle, in store order, and shares it as text', () => {
    const { list } = addShoppingItems([], ids('1 tbsp honey', '2 eggs', '1 cup spinach', 'Paper towels', '150 g salmon', 'Bread'), null, AT);
    const ticked = toggleShoppingItem(list, list[5].id); // the bread is in the cart
    expect(shoppingByAisle(ticked).map((g) => [g.aisle, g.items.map((i) => i.text)])).toEqual([
      ['produce', ['1 cup spinach']],
      ['protein', ['150 g salmon']],
      ['dairy', ['2 eggs']],
      ['pantry', ['1 tbsp honey']],
      ['other', ['Paper towels']],
    ]);
    const labels = { produce: 'Fruit and veg', protein: 'Protein', dairy: 'Dairy', grains: 'Grains', frozen: 'Frozen', pantry: 'Pantry', other: 'Other' };
    expect(shoppingText(ticked, labels, 'Shopping list')).toBe(
      'Shopping list\n\nFruit and veg\n- 1 cup spinach\n\nProtein\n- 150 g salmon\n\nDairy\n- 2 eggs\n\nPantry\n- 1 tbsp honey\n\nOther\n- Paper towels',
    );
  });

  it('reads a stored list, dropping anything broken and re-sorting unknown aisles', () => {
    expect(parseShoppingList('nope')).toEqual([]);
    expect(
      parseShoppingList([
        { id: 'a', text: '2 eggs', aisle: 'dairy', dish: 'Omelet', checked: true, addedAt: AT },
        { id: 'b', text: '1 cup rice', aisle: 'spaceship' },
        { id: 'c', text: '   ' },
        { text: 'no id' },
        null,
      ]),
    ).toEqual([
      { id: 'a', text: '2 eggs', aisle: 'dairy', dish: 'Omelet', checked: true, addedAt: AT },
      { id: 'b', text: '1 cup rice', aisle: 'grains', dish: null, checked: false, addedAt: '' },
    ]);
  });
});
