// Her stage: a day of plates. What each stage leans on, what she can't face stays
// out, the day answers how she feels, and it never repeats itself or adds a risk.

import type { MealKind } from '@core/aiSchemas.ts';
import { setContentLanguage } from '@core/contentLanguage.ts';
import { DISH_BRINGS } from '@core/dishNutrition.ts';
import type { Need } from '@core/feelGood.ts';
import { DIETS } from '@core/personal.ts';
import { HOUSE_DISHES, LEAVE_OUTS, leftOutNow, needsNoHeat, recipeEnglish, type RecipePrefs, suitsEater } from '@core/recipes.ts';
import { riskyDish } from '@core/safeFoods.ts';
import {
  amountWord,
  anotherPlate,
  basesFor,
  bringsOf,
  goodBases,
  herDay,
  type HerMeals,
  ideaBrings,
  ideaSuits,
  leaveOutsFor,
  needsFor,
  PLATES,
  stageAmounts,
  stageNutrients,
} from '@core/stageMeals.ts';
import { MOVE_STAGES, type MoveStage, stageGroup } from '@core/stageMoves.ts';

const FIRST_DAY = 20800;
const FORTNIGHT = Array.from({ length: 14 }, (_, i) => FIRST_DAY + i);
const eats = (over: Partial<RecipePrefs> = {}): RecipePrefs => ({ diet: 'any', avoid: [], focus: null, hers: true, ...over });
function her(stage: MoveStage, over: Partial<HerMeals> & { age?: number } = {}): HerMeals {
  const { age = stageGroup(stage) === 'change' ? 52 : 31, feeding = stageGroup(stage) === 'born', ...rest } = over;
  return {
    stage,
    feeding,
    amounts: stageAmounts({ stage, feeding, age, fiberG: 28, proteinG: 95 }),
    needs: ['good'],
    mild: false,
    dayNumber: FIRST_DAY,
    ...rest,
    prefs: { ...eats(), ...(stageGroup(stage) === 'expecting' ? { expecting: true } : {}), ...rest.prefs },
  };
}
const keys = (h: HerMeals) => herDay(h).plates.map((p) => p.recipe.key);
const dish = (key: string) => HOUSE_DISHES.find((r) => r.key === key)!;

afterEach(() => setContentLanguage('en'));

describe('what a stage leans on', () => {
  it('asks for the amounts the NIH gives for her age and stage', () => {
    const at = (stage: MoveStage, feeding: boolean, age: number) => {
      const { iron, calcium, folate, choline } = stageAmounts({ stage, feeding, age, fiberG: 28, proteinG: 95 });
      return [iron, calcium, folate, choline];
    };
    expect(at('second', false, 31)).toEqual([27, 1000, 600, 450]);
    expect(at('mending', true, 31)).toEqual([9, 1000, 500, 550]);
    expect(at('stronger', false, 31)).toEqual([18, 1000, 400, 425]);
    expect(at('changing', false, 48)).toEqual([18, 1000, 400, 425]);
    expect(at('after', false, 57)).toEqual([8, 1200, 400, 425]);
  });

  it('names three for every stage, folate first at the start of a pregnancy', () => {
    for (const stage of MOVE_STAGES) for (const feeding of [true, false]) expect(new Set(stageNutrients(stage, feeding)).size).toBe(3);
    expect(stageNutrients('first', false)[0]).toBe('folate');
    expect(stageNutrients('after', false)[0]).toBe('calcium');
    expect([0, 0.39, 0.4, 0.6, 0.95, 1].map(amountWord)).toEqual(['some', 'some', 'half', 'most', 'all', 'all']);
  });
});

describe('her day', () => {
  it('has four plates that bring most of what her stage asks for, and enough to eat', () => {
    for (const stage of MOVE_STAGES) {
      for (const dayNumber of FORTNIGHT) {
        const day = herDay(her(stage, { dayNumber }));
        expect([stage, dayNumber, day.plates.map((p) => p.meal)]).toEqual([stage, dayNumber, [...PLATES]]);
        const shares = day.bars.map((b) => b.share);
        expect([stage, dayNumber, shares.reduce((a, b) => a + b, 0) / 3 > 0.6]).toEqual([stage, dayNumber, true]);
        // Real food, never a small day.
        expect([stage, dayNumber, day.plates.reduce((n, p) => n + p.recipe.calories, 0) >= 1450]).toEqual([stage, dayNumber, true]);
      }
    }
  });

  it('is the same all day, and another one tomorrow', () => {
    expect(keys(her('second'))).toEqual(keys(her('second')));
    for (const stage of MOVE_STAGES) {
      const days = FORTNIGHT.map((dayNumber) => keys(her(stage, { dayNumber })));
      const again = days.slice(1).filter((d, i) => d.some((k) => days[i].includes(k))).length;
      expect([stage, again <= 2]).toEqual([stage, true]);
      for (const d of days) expect(new Set(d).size).toBe(4);
    }
  });

  it('has fish on two or three days a week, once a day, as the FDA says for pregnancy', () => {
    for (const stage of MOVE_STAGES) {
      const fishy = FORTNIGHT.map((dayNumber) => herDay(her(stage, { dayNumber })).plates.filter((p) => p.recipe.contains.some((c) => c === 'fish' || c === 'shellfish')).length);
      expect(Math.max(...fishy)).toBeLessThanOrEqual(1);
      const days = fishy.filter(Boolean).length;
      expect([stage, days >= 2 && days <= 6]).toEqual([stage, true]);
    }
  });

  it('never puts anything risky in front of someone who is pregnant', () => {
    for (const stage of ['first', 'second', 'third', 'unsure'] as const)
      for (const diet of DIETS) for (const dayNumber of FORTNIGHT.slice(0, 7)) for (const p of herDay(her(stage, { dayNumber, prefs: eats({ diet, expecting: true }) })).plates) expect([p.recipe.key, riskyDish(p.recipe)]).toEqual([p.recipe.key, false]);
  });

  it('keeps out what she cannot face, and gives fewer plates before it breaks that', () => {
    for (const notNow of LEAVE_OUTS) {
      for (const p of herDay(her('first', { needs: ['queasy'], prefs: eats({ expecting: true, notNow: [notNow] }) })).plates) expect([notNow, p.recipe.key, leftOutNow(p.recipe, [notNow])]).toEqual([notNow, p.recipe.key, false]);
    }
    // The hard first weeks: nothing hot, nothing that smells, no meat. There's still a whole day.
    const hard = herDay(her('first', { needs: ['queasy'], prefs: eats({ expecting: true, notNow: ['smells', 'hotFood', 'meat', 'chicken'] }) }));
    expect(hard.plates).toHaveLength(4);
    expect(hard.plates.every((p) => needsNoHeat(p.recipe))).toBe(true);
    const narrow = herDay(her('second', { prefs: eats({ diet: 'vegan', avoid: ['nuts', 'gluten', 'soy'], expecting: true }) }));
    expect(narrow.plates.length).toBeLessThan(4);
    for (const p of narrow.plates) expect(suitsEater(p.recipe, eats({ diet: 'vegan', avoid: ['nuts', 'gluten', 'soy'], expecting: true }))).toBe(true);
  });

  it('answers how today feels, and says so once', () => {
    const queasy = herDay(her('first', { needs: ['queasy'] }));
    expect(queasy.plates.filter((p) => p.why?.kind === 'need')).toHaveLength(1);
    const calm = herDay(her('changing', { mild: true }));
    for (const p of calm.plates) expect(recipeEnglish(p.recipe)).not.toMatch(/chili|jalapeno|sriracha|gochujang/i);
    for (const stage of MOVE_STAGES) {
      for (const needs of [['good'], ['energy'], ['heartburn'], ['oneHand']] as Need[][]) {
        const whys = herDay(her(stage, { needs })).plates.map((p) => JSON.stringify(p.why)).filter((w) => w !== 'null');
        expect([stage, needs, new Set(whys).size]).toEqual([stage, needs, whys.length]);
      }
    }
    expect(needsFor('tomorrow', ['queasy'])).toEqual(['good']);
    expect(needsFor('today', ['queasy'])).toEqual(['queasy']);
  });

  it('has more protein on a strong day and less time in the kitchen on a day of rest, and says why', () => {
    const sum = (days: ReturnType<typeof herDay>[], of: (r: (typeof HOUSE_DISHES)[number]) => number) => days.reduce((n, d) => n + d.plates.reduce((m, p) => m + of(p.recipe), 0), 0) / days.length;
    for (const stage of MOVE_STAGES)
      for (const diet of ['any', 'vegetarian'] as const) {
        const days = (kind: HerMeals['kind']) => FORTNIGHT.map((dayNumber) => herDay(her(stage, { dayNumber, kind, prefs: eats({ diet }) })));
        const [plain, strong, rest] = [days(null), days('strong'), days('rest')];
        expect([stage, diet, sum(strong, (r) => r.proteinG) > sum(plain, (r) => r.proteinG) + 3]).toEqual([stage, diet, true]);
        expect([stage, diet, sum(rest, (r) => r.minutes) < sum(plain, (r) => r.minutes) * 0.85]).toEqual([stage, diet, true]);
        // What her stage leans on stays about the same.
        const bars = (all: ReturnType<typeof herDay>[]) => all.reduce((n, d) => n + d.bars.reduce((m, b) => m + b.share, 0) / 3, 0) / all.length;
        for (const kind of [strong, rest]) expect([stage, diet, bars(kind) > bars(plain) - 0.1]).toEqual([stage, diet, true]);
        for (const d of strong) for (const p of d.plates) if (p.why?.kind === 'strong') expect(p.recipe.proteinG).toBeGreaterThanOrEqual(25);
        for (const d of rest) for (const p of d.plates) if (p.why?.kind === 'rest') expect([p.meal, p.recipe.minutes <= 20]).toEqual(['dinner', true]);
        expect(rest.some((d) => d.plates.some((p) => p.why?.kind === 'rest'))).toBe(true);
        if (diet === 'any') expect(strong.some((d) => d.plates.some((p) => p.why?.kind === 'strong'))).toBe(true);
      }
  });

  it('does not have the same lunch or dinner again within three days', () => {
    for (const stage of MOVE_STAGES)
      for (const diet of ['any', 'vegetarian', 'vegan'] as const) {
        const suppers: string[] = [];
        for (const dayNumber of FORTNIGHT) {
          const lately = Object.fromEntries(suppers.slice(-10).map((k, i, all) => [k, Math.ceil((all.length - i) / 2)]));
          const plates = herDay(her(stage, { dayNumber, lately, prefs: eats({ diet }) })).plates.filter((p) => p.meal === 'lunch' || p.meal === 'dinner');
          suppers.push(...plates.map((p) => p.recipe.key));
        }
        const again = suppers.filter((k, i) => suppers.slice(Math.max(0, i - 6), i).includes(k)).length;
        // A vegan has fewer of our dishes to go around.
        expect([stage, diet, again <= (diet === 'vegan' ? 3 : 0)]).toEqual([stage, diet, true]);
      }
  });

  it('only gives a nutrient as the reason when the dish has plenty of it', () => {
    for (const stage of MOVE_STAGES) {
      for (const dayNumber of FORTNIGHT.slice(0, 7)) {
        const h = her(stage, { dayNumber });
        for (const p of herDay(h).plates) {
          if (p.why?.kind === 'brings') expect([p.recipe.key, p.why.nutrient, bringsOf(p.recipe, p.why.nutrient) >= h.amounts[p.why.nutrient] * 0.2]).toEqual([p.recipe.key, p.why.nutrient, true]);
          if (p.why?.kind === 'fish') expect(DISH_BRINGS[p.recipe.key].omega3).toBeGreaterThanOrEqual(200);
        }
      }
    }
  });

  it('builds around what is settled, also the same planned dish twice', () => {
    const planned = dish('turkey-chili');
    const day = herDay(her('changing', { fixed: { lunch: { recipe: planned, planned: true }, dinner: { recipe: planned, planned: true } } }));
    expect(day.plates.map((p) => p.recipe.key).filter((k) => k === 'turkey-chili')).toHaveLength(2);
    expect(day.plates).toHaveLength(4);
    expect(day.plates.filter((p) => p.why?.kind === 'planned')).toHaveLength(2);
    // A dish that's settled for dinner isn't offered for lunch as well.
    for (const dayNumber of FORTNIGHT) expect(new Set(keys(her('second', { dayNumber, fixed: { dinner: { recipe: dish('lentil-spinach-soup'), planned: false } } }))).size).toBe(4);
  });

  it('keeps dinner to what the whole table can eat', () => {
    const dinners = ['lentil-bolognese', 'turkey-chili'];
    for (const dayNumber of FORTNIGHT) expect(dinners).toContain(herDay(her('stronger', { dayNumber, dinners })).plates.find((p) => p.meal === 'dinner')?.recipe.key);
  });

  it('has another idea for every meal, all of them before one comes back', () => {
    for (const meal of PLATES) {
      const h = her('second');
      const day = herDay(h);
      const seen: string[] = [day.plates.find((p) => p.meal === meal)!.recipe.key];
      for (let i = 0; i < 4; i++) {
        const next = anotherPlate(h, day, meal, seen)!;
        expect(seen).not.toContain(next.key);
        expect(suitsEater(next, h.prefs)).toBe(true);
        expect(day.plates.filter((p) => p.meal !== meal).map((p) => p.recipe.key)).not.toContain(next.key);
        seen.push(next.key);
      }
    }
    const only = her('second', { dinners: ['lentil-bolognese'] });
    expect(anotherPlate(only, herDay(only), 'dinner', [])).toBeNull();
  });
});

describe('leave out for now', () => {
  it('only asks what fits, and one that is on can always be taken off', () => {
    expect(leaveOutsFor('first', eats())).toContain('smells');
    expect(leaveOutsFor('changing', eats())).not.toContain('smells');
    expect(leaveOutsFor('changing', eats())).toContain('spicy');
    expect(leaveOutsFor('second', eats({ diet: 'vegan' }))).toEqual(['smells', 'hotFood', 'longCook']);
    expect(leaveOutsFor('changing', eats({ notNow: ['smells'] }))).toContain('smells');
  });

  it('means what it says', () => {
    expect(leftOutNow(dish('sheet-pan-salmon'), ['smells'])).toBe(true);
    expect(leftOutNow(dish('sheet-pan-salmon'), ['meat'])).toBe(false);
    expect(leftOutNow(dish('beef-lentil-stew'), ['meat'])).toBe(true);
    expect(leftOutNow(dish('bran-flakes-strawberries'), ['smells', 'hotFood', 'meat', 'longCook'])).toBe(false);
    expect(leftOutNow(dish('bran-flakes-strawberries'), ['dairy'])).toBe(true);
  });
});

describe('something new from the AI', () => {
  const idea = (name: string, ingredients: string[], steps: string[] = ['Put it in a bowl.'], minutes = 10) => ({ name, ingredients, steps, minutes });

  it('is asked for with foods she eats, and two that suit her stage when she has no wish', () => {
    expect(basesFor(eats({ diet: 'vegan' }))).toEqual(['beans', 'tofu']);
    expect(basesFor(eats({ avoid: ['fish', 'dairy'], practices: ['halal'], notNow: ['chicken', 'meat'] }))).toEqual(['eggs', 'shrimp', 'beans', 'tofu']);
    for (const stage of MOVE_STAGES) for (const day of [0, 1, 2]) expect(goodBases(stage, true, basesFor(eats()), day)).toHaveLength(2);
    expect(goodBases('first', false, ['tofu'], 3)).toEqual([]);
  });

  it('is left out when it has something she does not eat or cannot face', () => {
    const lentils = idea('Lentil bowl', ['1 cup lentils', '1 cup spinach']);
    expect(ideaSuits(lentils, eats(), false)).toBe(true);
    expect(ideaSuits(idea('Chicken bowl', ['5 oz chicken breast']), eats({ notNow: ['chicken'] }), false)).toBe(false);
    expect(ideaSuits(idea('Chicken bowl', ['5 oz chicken breast']), eats({ diet: 'vegetarian' }), false)).toBe(false);
    expect(ideaSuits(idea('Tazón de pollo', ['5 oz de pechuga de pollo']), eats({ notNow: ['chicken'] }), false)).toBe(false);
    expect(ideaSuits(idea('Yogurt bowl', ['1 cup Greek yogurt']), eats({ avoid: ['dairy'] }), false)).toBe(false);
    expect(ideaSuits(idea('Coconut oats', ['1 cup coconut milk', '1 tbsp peanut butter']), eats({ avoid: ['dairy'] }), false)).toBe(true);
    expect(ideaSuits(idea('Mushroom rice', ['1 cup mushrooms']), eats({ leaveOut: ['mushrooms'] }), false)).toBe(false);
    expect(ideaSuits(idea('Beans', ['1 cup beans', '1 tsp sriracha']), eats(), true)).toBe(false);
    expect(ideaSuits(idea('Stew', ['1 cup beans'], ['Simmer.'], 45), eats({ notNow: ['longCook'] }), false)).toBe(false);
  });

  it('stays cold when she wants nothing hot, in either language', () => {
    const cold = eats({ notNow: ['hotFood'] });
    expect(ideaSuits(idea('Beans', ['1 cup beans'], ['Warm the beans in a pan.']), cold, false)).toBe(false);
    expect(ideaSuits(idea('Frijoles', ['1 taza de frijoles'], ['Calienta los frijoles.']), cold, false)).toBe(false);
    expect(ideaSuits(idea('Frijoles', ['1 taza de frijoles'], ['Cocina a fuego medio.']), cold, false)).toBe(false);
    expect(ideaSuits(idea('Ensalada', ['1 taza de frijoles'], ['Mezcla todo en un tazón frío.']), cold, false)).toBe(true);
  });

  it('says what it brings from its ingredients, at most three things and no numbers', () => {
    expect(ideaBrings(idea('Beef and spinach', ['5 oz beef', '2 cups spinach']), 'second', false)).toEqual(['choline', 'iron']);
    expect(ideaBrings(idea('Green beans', ['1 cup green beans', '1 cup coconut milk']), 'second', false)).toEqual([]);
    expect(ideaBrings(idea('Salmón con frijoles', ['5 oz de salmón', '1 taza de frijoles', '1 taza de espinacas', '1/2 taza de yogur']), 'first', false).length).toBeLessThanOrEqual(3);
  });
});

it('reads the same in Spanish', () => {
  const english = PLATES.map((meal: MealKind) => herDay(her('second')).plates.find((p) => p.meal === meal)?.recipe.key);
  setContentLanguage('es');
  expect(PLATES.map((meal: MealKind) => herDay(her('second')).plates.find((p) => p.meal === meal)?.recipe.key)).toEqual(english);
});
