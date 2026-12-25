// Menu Scan's rules: what an answer about a menu has to look like, how pages
// become one menu, and which three dishes suit today.

import { menuPageSpec } from '@core/aiSchemas.ts';
import {
  dishCalories,
  dishesOnPage,
  dishProtein,
  joinPages,
  longPages,
  MENU_PAGE_DISHES,
  type MenuDay,
  menuDay,
  type MenuDish,
  type MenuPageAnswer,
  menuSections,
  pickThree,
  readMenuScan,
  searchMenu,
} from '@core/menuScan.ts';
import { eaterCanHave, type EatingPrefsLike, needsTags } from '@core/menuEater.ts';
import { toJsonSchema, validate } from '@core/schema.ts';

const answer = (over: Partial<MenuPageAnswer['sections'][0]['dishes'][0]> = {}): MenuPageAnswer => ({
  is_menu: true,
  readable: true,
  sections: [{ section: 'Mains', dishes: [{ n: 'Grilled salmon', t: 'main', c: [520, 640], p: [36, 44], s: 'high', ...over }] }],
});
const problems = (a: unknown) => validate(menuPageSpec.schema, a);

/** A dish with exactly these numbers. */
const dish = (name: string, calories: number, protein: number, over: Partial<MenuDish> = {}): MenuDish => ({
  name,
  section: 'Mains',
  type: 'main',
  cal_low: calories,
  cal_high: calories,
  protein_low: protein,
  protein_high: protein,
  confidence: 'high',
  page: 1,
  ...over,
});
const names = (dishes: readonly MenuDish[], day: MenuDay, eater: EatingPrefsLike | null = null, logged?: ReadonlySet<string>) => pickThree(dishes, day, eater, logged).map((p) => p.dish.name);

describe('What a page of a menu has to look like', () => {
  it('takes a full answer, and one without the parts that can be left out', () => {
    expect(problems(answer())).toEqual([]);
    expect(problems(answer({ o: 'Salmón a la parrilla', m: 580, x: ['fish'] }))).toEqual([]);
    expect(problems({ is_menu: false, readable: true, sections: [] })).toEqual([]);
  });

  it('refuses anything else', () => {
    expect(problems(answer({ n: '' }))).not.toEqual([]);
    expect(problems(answer({ t: 'soup' as never }))).not.toEqual([]);
    expect(problems(answer({ c: [520] }))).not.toEqual([]);
    expect(problems(answer({ c: [520, 640, 700] }))).not.toEqual([]);
    expect(problems(answer({ p: [-1, 40] }))).not.toEqual([]);
    expect(problems(answer({ s: 'sure' as never }))).not.toEqual([]);
    expect(problems(answer({ x: ['gluten-free'] as never }))).not.toEqual([]);
    expect(problems(answer({ price: 18 } as never))).not.toEqual([]);
    expect(problems({ readable: true, sections: [] })).not.toEqual([]);
  });

  it('tells Claude which parts can be left out', () => {
    const json = JSON.stringify(toJsonSchema(menuPageSpec.schema));
    expect(json).toContain('"required":["n","t","c","p","s"]');
    expect(json).toContain('"required":["is_menu","readable","sections"]');
  });

  it('refuses a range the wrong way round, and protein its calories cannot hold', () => {
    expect(menuPageSpec.check?.(answer())).toBeNull();
    expect(menuPageSpec.check?.(answer({ c: [640, 520] }))).not.toBeNull();
    expect(menuPageSpec.check?.(answer({ p: [44, 36] }))).not.toBeNull();
    expect(menuPageSpec.check?.(answer({ c: [100, 150], p: [60, 70] }))).not.toBeNull();
  });
});

describe('A page as dishes', () => {
  it('has every fact, and only what the page gave', () => {
    expect(dishesOnPage(answer({ o: 'Salmón a la parrilla', m: 580 }), 2)).toEqual({
      status: 'ok',
      dishes: [{ name: 'Grilled salmon', original_name: 'Salmón a la parrilla', section: 'Mains', type: 'main', cal_low: 520, cal_high: 640, protein_low: 36, protein_high: 44, printed_calories: 580, confidence: 'high', page: 2 }],
    });
    expect(dishesOnPage(answer(), 1).dishes[0]).not.toHaveProperty('original_name');
    expect(dishesOnPage(answer(), 1).dishes[0]).not.toHaveProperty('printed_calories');
  });

  it("doesn't show the same name twice when nothing was translated", () => {
    expect(dishesOnPage(answer({ o: 'GRILLED SALMON' }), 1).dishes[0]).not.toHaveProperty('original_name');
  });

  it('knows a photo of something else from a menu it could not read', () => {
    expect(dishesOnPage({ ...answer(), is_menu: false }, 1)).toEqual({ status: 'not_menu', dishes: [] });
    expect(dishesOnPage({ ...answer(), readable: false }, 1)).toEqual({ status: 'unreadable', dishes: [] });
    expect(dishesOnPage({ is_menu: true, readable: true, sections: [] }, 1)).toEqual({ status: 'unreadable', dishes: [] });
  });
});

describe('Pages as one menu', () => {
  const page = (n: number, ...list: string[]) => ({ status: 'ok' as const, dishes: list.map((name) => dish(name, 500, 30, { page: n })) });
  const bad = (status: 'not_menu' | 'unreadable' | 'failed') => ({ status, dishes: [] });

  it('shows what worked and says which page did not', () => {
    const scan = joinPages([page(1, 'Salmon'), bad('unreadable'), page(3, 'Flan')]);
    expect(scan.status).toBe('ok');
    expect(scan.pages).toEqual(['ok', 'unreadable', 'ok']);
    expect(scan.dishes.map((d) => d.name)).toEqual(['Salmon', 'Flan']);
  });

  it('lists a dish once when two photos overlap, but keeps two that share a name on one page', () => {
    expect(joinPages([page(1, 'Salmon', 'Steak'), page(2, 'STEAK', 'Pho')]).dishes.map((d) => d.name)).toEqual(['Salmon', 'Steak', 'Pho']);
    expect(joinPages([page(1, 'House salad', 'House salad')]).dishes).toHaveLength(2);
  });

  it('gives the reason that is easiest to put right when nothing could be read', () => {
    expect(joinPages([bad('not_menu')]).status).toBe('not_menu');
    expect(joinPages([bad('not_menu'), bad('unreadable')]).status).toBe('unreadable');
    expect(joinPages([bad('unreadable'), bad('failed'), bad('not_menu')]).status).toBe('failed');
  });

  it('is checked again on the phone', () => {
    const good = { pages: ['ok'], dishes: [dish('Salmon', 500, 40)] };
    expect(readMenuScan(good)).toEqual(good);
    expect(readMenuScan(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(readMenuScan(null)).toBeNull();
    expect(readMenuScan({ ...good, dishes: [] })).toBeNull();
    expect(readMenuScan({ ...good, pages: ['fine'] })).toBeNull();
    expect(readMenuScan({ ...good, dishes: [{ ...good.dishes[0], cal_low: 'lots' }] })).toBeNull();
    expect(readMenuScan({ ...good, dishes: [{ name: 'Salmon' }] })).toBeNull();
  });

  it('knows a page whose list was cut short', () => {
    const many = Array.from({ length: MENU_PAGE_DISHES }, (_, i) => dish(`Dish ${i}`, 500, 30, { page: 2 }));
    expect(longPages([dish('Salmon', 500, 30), ...many])).toEqual([2]);
    expect(longPages(many.slice(1))).toEqual([]);
  });
});

describe('Numbers for one dish', () => {
  it("uses the menu's own calories, or the middle of the range", () => {
    expect(dishCalories(dish('Salmon', 0, 0, { cal_low: 520, cal_high: 640 }))).toBe(580);
    expect(dishCalories(dish('Salmon', 0, 0, { cal_low: 520, cal_high: 640, printed_calories: 610 }))).toBe(610);
    expect(dishProtein(dish('Salmon', 0, 0, { protein_low: 35, protein_high: 42 }))).toBe(39);
  });
});

describe('Three for today', () => {
  const MENU = [
    dish('Garden salad', 180, 5, { type: 'starter', section: 'Starters' }),
    dish('Wings', 700, 48, { type: 'starter', section: 'Starters' }),
    dish('Salmon', 580, 40),
    dish('Steak', 850, 62),
    dish('Pasta', 900, 24),
    dish('Chicken bowl', 620, 45),
    dish('Protein shake', 200, 60, { type: 'drink', section: 'Drinks' }),
    dish('Mystery special', 500, 70, { confidence: 'low' }),
  ];

  it('Lose and Maintain: only what stays under the max, the most of the protein still needed first', () => {
    expect(menuDay({ mode: 'max', calories: 1800, proteinG: 110 }, { calories: 1100, proteinG: 30 })).toEqual({ roomKcal: 700, proteinNeedG: 80 });
    const picks = pickThree(MENU, { roomKcal: 700, proteinNeedG: 80 });
    expect(picks.map((p) => p.dish.name)).toEqual(['Wings', 'Chicken bowl', 'Salmon']);
    expect(picks.every((p) => !p.over && p.reason === 'adds')).toBe(true);
  });

  it('Gain: nothing is too much', () => {
    expect(menuDay({ mode: 'target', calories: 2600, proteinG: 150 }, { calories: 2500, proteinG: 50 })).toEqual({ roomKcal: null, proteinNeedG: 100 });
    const picks = pickThree(MENU, { roomKcal: null, proteinNeedG: 100 });
    expect(picks.map((p) => p.dish.name)).toEqual(['Steak', 'Wings', 'Chicken bowl']);
    expect(picks.some((p) => p.over)).toBe(false);
  });

  it('never picks a drink or a dish it was not sure of', () => {
    const picks = names(MENU, { roomKcal: null, proteinNeedG: 100 });
    expect(picks).not.toContain('Protein shake');
    expect(picks).not.toContain('Mystery special');
    expect(names(MENU.slice(-2), { roomKcal: null, proteinNeedG: 100 })).toEqual([]);
  });

  it('counts protein only up to what is still needed, so mains win once a dish has enough', () => {
    const picks = pickThree(MENU, { roomKcal: 700, proteinNeedG: 30 });
    expect(picks.map((p) => p.dish.name)).toEqual(['Chicken bowl', 'Salmon', 'Wings']);
    expect(picks.every((p) => p.reason === 'covers')).toBe(true);
  });

  it('nothing fits: the highest-protein mains, marked as over the max', () => {
    const picks = pickThree(MENU, { roomKcal: 100, proteinNeedG: 80 });
    expect(picks.map((p) => p.dish.name)).toEqual(['Steak', 'Chicken bowl', 'Salmon']);
    expect(picks.every((p) => p.over)).toBe(true);
  });

  it('one fits: it comes first, and mains make it up to three', () => {
    const picks = pickThree(MENU, { roomKcal: 200, proteinNeedG: 80 });
    expect(picks.map((p) => [p.dish.name, p.over])).toEqual([
      ['Garden salad', false],
      ['Steak', true],
      ['Chicken bowl', true],
    ]);
  });

  it('already over the max: the same, and there is still something to pick with no mains on the menu', () => {
    expect(pickThree(MENU, { roomKcal: -300, proteinNeedG: 20 }).map((p) => [p.dish.name, p.over])).toEqual([
      ['Steak', true],
      ['Chicken bowl', true],
      ['Salmon', true],
    ]);
    expect(names(MENU.slice(0, 2), { roomKcal: -300, proteinNeedG: 20 })).toEqual(['Wings', 'Garden salad']);
  });

  it('protein already in: mains, from different sections', () => {
    const menu = [
      dish('Soup', 300, 60, { type: 'starter', section: 'Starters' }),
      dish('Steak', 600, 62, { section: 'Grill' }),
      dish('Ribs', 600, 55, { section: 'Grill' }),
      dish('Pork chop', 600, 50, { section: 'Grill' }),
      dish('Carbonara', 600, 28, { section: 'Pasta' }),
      dish('Fish tacos', 600, 30, { section: 'Tacos' }),
    ];
    const picks = pickThree(menu, { roomKcal: 900, proteinNeedG: 0 });
    expect(picks.map((p) => p.dish.name)).toEqual(['Steak', 'Fish tacos', 'Carbonara']);
    expect(picks.every((p) => p.reason === 'after')).toBe(true);
    // Two sections: each has a turn, then the first comes round again.
    expect(names(menu.slice(0, 5), { roomKcal: 900, proteinNeedG: 0 })).toEqual(['Steak', 'Carbonara', 'Ribs']);
    // No other mains: then the rest.
    expect(names(menu.slice(0, 2), { roomKcal: 900, proteinNeedG: 0 })).toEqual(['Steak', 'Soup']);
  });

  it('fewer calories never move a dish up', () => {
    const days: MenuDay[] = [
      { roomKcal: 2000, proteinNeedG: 80 },
      { roomKcal: 2000, proteinNeedG: 20 },
      { roomKcal: 2000, proteinNeedG: 0 },
      { roomKcal: null, proteinNeedG: 80 },
      { roomKcal: -100, proteinNeedG: 80 },
    ];
    for (const day of days) {
      const heavy = [dish('First', 900, 40), dish('Second', 800, 40), dish('Third', 700, 40), dish('Fourth', 600, 40)];
      const before = names(heavy, day);
      for (let i = 0; i < heavy.length; i++) {
        const lighter = heavy.map((d, at) => (at === i ? { ...d, cal_low: 60, cal_high: 60 } : d));
        // Only the max can let a dish in. Among dishes that all fit, or all don't, the order is the same.
        if (day.roomKcal === null || day.roomKcal > 900) expect(names(lighter, day)).toEqual(before);
      }
      expect(before).toEqual(['First', 'Second', 'Third']);
    }
    // Two that both go over: the lighter one doesn't come first.
    expect(names([dish('Big', 900, 40), dish('Small', 500, 40)], { roomKcal: 0, proteinNeedG: 80 })).toEqual(['Big', 'Small']);
  });

  it('what was logged from it makes room for the next one', () => {
    expect(names(MENU, { roomKcal: 700, proteinNeedG: 80 }, null, new Set(['Wings']))).toEqual(['Chicken bowl', 'Salmon', 'Garden salad']);
  });
});

describe('How someone eats', () => {
  const eats = (over: Partial<EatingPrefsLike>): EatingPrefsLike => ({ diet: 'any', avoid: [], practices: [], ...over });
  const MENU = [
    dish('Carbonara', 900, 35, { contains: ['pork', 'dairy', 'eggs', 'gluten', 'starch'] }),
    dish('Grilled salmon', 580, 40, { contains: ['fish'] }),
    dish('Tofu bowl', 520, 28, { contains: ['soy', 'starch'] }),
    dish('Cheeseburger', 850, 42, { contains: ['beef', 'dairy', 'gluten', 'starch'] }),
    dish('Tuna tartare', 300, 30, { contains: ['fish', 'raw'] }),
  ];
  const can = (eater: EatingPrefsLike) => MENU.filter((d) => eaterCanHave(d, eater)).map((d) => d.name);

  it('keeps out what clearly does not suit them', () => {
    expect(can(eats({}))).toHaveLength(5);
    expect(can(eats({ diet: 'vegan' }))).toEqual(['Tofu bowl']);
    expect(can(eats({ diet: 'pescatarian' }))).toEqual(['Grilled salmon', 'Tofu bowl', 'Tuna tartare']);
    expect(can(eats({ avoid: ['dairy'] }))).toEqual(['Grilled salmon', 'Tofu bowl', 'Tuna tartare']);
    expect(can(eats({ practices: ['halal'] }))).not.toContain('Carbonara');
    expect(can(eats({ practices: ['kosher'] }))).not.toContain('Cheeseburger');
    expect(can(eats({ practices: ['low_carb'] }))).toEqual(['Grilled salmon', 'Tuna tartare']);
    expect(can(eats({ expecting: true }))).not.toContain('Tuna tartare');
    expect(names(MENU, { roomKcal: null, proteinNeedG: 100 }, eats({ diet: 'vegan' }))).toEqual(['Tofu bowl']);
  });

  it('goes by the name when nobody asked what is in a dish', () => {
    expect(eaterCanHave(dish('Bistec a la plancha', 600, 50), eats({ diet: 'vegetarian' }))).toBe(false);
    expect(eaterCanHave(dish('Grilled steak', 600, 50, { original_name: 'Bistec' }), eats({ practices: ['no_beef'] }))).toBe(false);
    expect(eaterCanHave(dish('Salmon sashimi', 300, 30), eats({ expecting: true }))).toBe(false);
    expect(eaterCanHave(dish('Garden salad', 200, 5), eats({ diet: 'vegan' }))).toBe(true);
  });

  it("asks what's in a dish only when it matters", () => {
    expect(needsTags(eats({}))).toBe(false);
    expect(needsTags(eats({ practices: ['mediterranean'] }))).toBe(false);
    expect(needsTags(eats({ diet: 'vegan' }))).toBe(true);
    expect(needsTags(eats({ avoid: ['nuts'] }))).toBe(true);
    expect(needsTags(eats({ expecting: true }))).toBe(true);
  });
});

describe('The full menu', () => {
  const MENU = [
    dish('Garden salad', 180, 5, { section: 'Starters' }),
    dish('Chicken in mole', 700, 45, { section: 'Mains', original_name: 'Pollo en mole' }),
    dish('Flan', 300, 8, { section: '' }),
    dish('Beef broth', 300, 20, { section: 'STARTERS', page: 2 }),
  ];

  it('keeps its own headings and order', () => {
    expect(menuSections(MENU).map((x) => [x.title, x.dishes.map((d) => d.name)])).toEqual([
      ['Starters', ['Garden salad', 'Beef broth']],
      ['Mains', ['Chicken in mole']],
      ['', ['Flan']],
    ]);
  });

  it('finds a dish by either name or its heading, without accents', () => {
    expect(searchMenu(MENU, 'pollo').map((d) => d.name)).toEqual(['Chicken in mole']);
    expect(searchMenu(MENU, 'MOLÉ chick').map((d) => d.name)).toEqual(['Chicken in mole']);
    expect(searchMenu(MENU, 'starters')).toHaveLength(2);
    expect(searchMenu(MENU, 'ramen')).toEqual([]);
    expect(searchMenu(MENU, '  ')).toHaveLength(4);
  });
});
