// Stage 53 part 2: built-in content reads in the app's language, and the
// matchers that read what people type, log and buy understand Spanish.

import { coachMoveFor, fridgeItemsIn, fridgeMatches } from '@core/coachMoves.ts';
import { contentLanguage, english, setContentLanguage } from '@core/contentLanguage.ts';
import { cuisineFor, EATING_OUT_GUIDE, guidePicks, lineName } from '@core/eatingOut.ts';
import { CRAVINGS, matchCraving } from '@core/flips.ts';
import { groceryQuery } from '@core/grocery.ts';
import type { MealRecord } from '@core/meals.ts';
import { EASY_ADDS, findPlants, plantByKey, plantsAndFiber } from '@core/plants.ts';
import { dishValue, priceLine } from '@core/proteinValue.ts';
import { RECIPES } from '@core/recipes.ts';
import { aisleOf } from '@core/shopping.ts';
import { learnTaste, mentionsProtein } from '@core/taste.ts';
import { BUILT_IN_WORKOUTS } from '@core/workoutIdeas.ts';
import { distanceIn, minutesIn, parseWorkoutParts, parseWorkoutText } from '@core/workoutText.ts';

afterEach(() => setContentLanguage('en'));

const keys = (text: string) => findPlants(text).map((p) => p.key);

describe('built-in content in the app language', () => {
  it('reads a recipe in Spanish, and back in English, from the same object', () => {
    const recipe = RECIPES.find((r) => r.key === 'tuna-white-bean-salad');
    expect(recipe?.name).toBe('Tuna and white bean salad');
    setContentLanguage('es');
    expect(contentLanguage()).toBe('es');
    expect(recipe?.name).toBe('Ensalada de atún y frijoles blancos');
    expect(recipe?.ingredients[5]).toBe('1/2 limón amarillo');
    // Matching always has the English to hand.
    expect(recipe && english(recipe).name).toBe('Tuna and white bean salad');
    setContentLanguage('en');
    expect(recipe?.ingredients[5]).toBe('1/2 lemon');
  });

  it('keeps the same list object while the language stays the same, so screens do not redraw', () => {
    setContentLanguage('es');
    const first = RECIPES[0].ingredients;
    expect(RECIPES[0].ingredients).toBe(first);
  });

  it('shows flips, eating out picks, plants, easy adds and workouts in Spanish', () => {
    setContentLanguage('es');
    expect(CRAVINGS.find((c) => c.key === 'burger')?.label).toBe('Hamburguesa');
    expect(EATING_OUT_GUIDE.flatMap((g) => g.picks).some((p) => p.name === 'Fajitas de pollo')).toBe(true);
    expect(plantByKey('sweet potato')?.name).toBe('Camote');
    expect(plantByKey('lime')?.name).toBe('Limón verde');
    expect(EASY_ADDS.find((a) => a.key === 'berries')?.shop).toBe('Frutos rojos congelados');
    const wake = BUILT_IN_WORKOUTS.find((w) => w.key === 'wake-up-10');
    expect(wake?.name).toBe('Despierta en diez minutos');
    expect(wake?.moves[0].detail).toBe('40 seg');
    expect(wake?.moves[2].name).toBe('Lagartijas (con rodillas se vale)');
  });

  it('names an eating out order with "con ... y ..." in Spanish', () => {
    const pick = guidePicks('mexican', { diet: 'any', avoid: [] }).find((p) => p.powerUps.length >= 2);
    if (!pick) throw new Error('no pick with two power-ups');
    const line = { pick, powerUps: pick.powerUps.slice(0, 2).map((u) => u.key) };
    expect(lineName(line)).toMatch(/ with .+ and /);
    setContentLanguage('es');
    expect(lineName(line)).toMatch(/ con .+ y /);
  });
});

describe('Spanish cravings, cuisines and coach moves', () => {
  it('finds the craving', () => {
    expect(matchCraving('se me antoja una pizza')?.key).toBe('pizza');
    expect(matchCraving('quiero unas papas fritas')?.key).toBe('fries');
    expect(matchCraving('unos hot cakes')?.key).toBe('pancakes');
    expect(matchCraving('una malteada de fresa')?.key).toBe('milkshake');
    // Stage 53 part 3: cravings from the world's kitchens.
    expect(matchCraving('se me antoja una sopa de fideo')?.key).toBe('ramen');
    expect(matchCraving('quiero pollo a la naranja')?.key).toBe('orange-chicken');
    expect(matchCraving('un arroz chino')?.key).toBe('orange-chicken');
    expect(matchCraving('pollo a la mantequilla')?.key).toBe('curry');
    expect(matchCraving('unas empanaditas')?.key).toBe('empanadas');
    expect(matchCraving('unas salteñas')?.key).toBe('empanadas');
    expect(matchCraving('fideos tailandeses')?.key).toBe('pad-thai');
    expect(matchCraving('un shawarma')?.key).toBe('gyro');
    setContentLanguage('es');
    expect(CRAVINGS.find((c) => c.key === 'orange-chicken')?.label).toBe('Pollo a la naranja');
    expect(CRAVINGS.find((c) => c.key === 'curry')?.flips[2].name).toBe('Dal de lenteja roja con tofu');
    setContentLanguage('en');
  });

  it('finds the cuisine', () => {
    expect(cuisineFor('la taquería de la esquina')).toBe('mexican');
    expect(cuisineFor('comida china')).toBe('chinese');
    expect(cuisineFor('una parrilla argentina')).toBe('steakhouse');
    expect(cuisineFor('comida coreana')).toBe('korean');
    expect(cuisineFor('un restaurante vietnamita')).toBe('vietnamese');
    expect(cuisineFor('comida cubana')).toBe('caribbean');
    expect(cuisineFor('la pupusería')).toBe('latin');
    expect(cuisineFor('una cevichería peruana')).toBe('latin');
  });

  it('finds what is in the kitchen, and a dish that uses it', () => {
    expect(fridgeItemsIn('tengo huevos, espinaca y arroz', 'any', [])).toEqual(['eggs', 'rice', 'veggies']);
    expect(fridgeItemsIn('solo leche de almendras', 'any', [])).not.toContain('milk');
    const [best] = fridgeMatches(['eggs'], { diet: 'any', avoid: [], focus: null });
    setContentLanguage('es');
    const [shown] = fridgeMatches(['eggs'], { diet: 'any', avoid: [], focus: null });
    expect(shown.recipeKey).toBe(best.recipeKey);
    expect(shown.have.some((l) => /huevo/i.test(l))).toBe(true);
  });

  it('reads coach moves typed in Spanish', () => {
    expect(coachMoveFor('¿qué hago con lo que hay en mi refri?')).toBe('fridge');
    expect(coachMoveFor('sorpréndeme')).toBe('surprise');
  });
});

describe('the plant garden reads Spanish', () => {
  it('finds plants in a Spanish meal', () => {
    expect(keys('Tacos de frijoles con aguacate y cebolla')).toEqual(expect.arrayContaining(['pinto beans', 'avocado', 'onion']));
    expect(keys('Licuado de plátano y fresas con avena')).toEqual(expect.arrayContaining(['banana', 'strawberry', 'oats']));
    expect(keys('Ensalada de espinaca con nueces y betabel')).toEqual(expect.arrayContaining(['leafy greens', 'spinach', 'walnut', 'beet']));
    expect(keys('Café con leche')).toEqual(['coffee']);
  });

  it('tells lime from lemon and plantain from banana', () => {
    expect(keys('agua de limón')).toEqual(['lime']);
    expect(keys('limón amarillo')).toEqual(['lemon']);
    expect(keys('plátano macho frito')).toEqual(['plantain']);
    expect(keys('plátano')).toEqual(['banana']);
  });

  it('reads a sauce by what it is made of', () => {
    expect(keys('pollo en salsa de ajo')).toEqual(['garlic']);
    expect(keys('salsa de soya')).toEqual(['soybeans']);
    expect(findPlants('salsa de soya')[0].fiber).toBe(0);
    expect(keys('pasta con salsa marinara')).toEqual(expect.arrayContaining(['wheat', 'tomato']));
    expect(keys('pasta con salsa marinara')).not.toContain('cilantro');
    expect(keys('tacos con salsa')).toEqual(expect.arrayContaining(['tomato', 'onion', 'cilantro']));
  });

  it('keeps English cooking words from reading as Spanish', () => {
    expect(keys('Sheet pan chicken')).toEqual([]);
    expect(keys('Pan-seared salmon with rice')).toEqual(['rice']);
    expect(keys("Papa John's pepperoni pizza")).toEqual(['tomato', 'wheat']);
  });

  it('gives juice little of the fruit fiber, in Spanish too', () => {
    expect(plantsAndFiber('jugo de naranja').fiberG).toBeLessThan(plantsAndFiber('naranja').fiberG);
  });

  it('finds the same plants in a recipe whichever language it shows in', () => {
    for (const r of RECIPES.slice(0, 12)) {
      const en = keys([english(r).name, ...english(r).ingredients].join('\n'));
      setContentLanguage('es');
      const es = keys([r.name, ...r.ingredients].join('\n'));
      setContentLanguage('en');
      const shared = en.filter((k) => es.includes(k));
      expect(shared.length).toBeGreaterThanOrEqual(Math.max(1, en.length - 2));
    }
  });
});

describe('a Power Up described in Spanish', () => {
  it('reads the activity, time and distance', () => {
    const run = parseWorkoutText('corrí 5 km en 30 minutos');
    expect(run).toMatchObject({ activity: 'run', minutes: 30, distanceKm: 5, speedKmh: 10 });
    expect(parseWorkoutText('una hora de pesas')).toMatchObject({ activity: 'strength', minutes: 60 });
    expect(parseWorkoutText('fútbol con amigos 90 minutos')).toMatchObject({ label: 'Soccer', minutes: 90 });
    expect(parseWorkoutText('futbol americano 1 hora')).toMatchObject({ label: 'Football', minutes: 60 });
    expect(parseWorkoutText('nadé una hora y media')).toMatchObject({ activity: 'swim', minutes: 90 });
    expect(parseWorkoutText('media hora de yoga suave')).toMatchObject({ activity: 'yoga', minutes: 30, intensity: 'easy' });
    expect(minutesIn('1 hora 15 minutos')).toBe(75);
    expect(distanceIn('medio maratón'.normalize('NFKD').replace(/[̀-ͯ]/g, ''))).toBe(21.1);
    expect(distanceIn('3 millas')).toBeCloseTo(4.83, 1);
  });

  it('tells table tennis from tennis, in both languages', () => {
    expect(parseWorkoutText('tenis de mesa 30 min').label).toBe('Table tennis');
    expect(parseWorkoutText('table tennis 30 min').label).toBe('Table tennis');
    expect(parseWorkoutText('tenis 45 min').label).toBe('Tennis');
  });

  it('shows the label in Spanish', () => {
    setContentLanguage('es');
    expect(parseWorkoutText('corrí 20 minutos').label).toBe('Correr');
    expect(parseWorkoutText('algo de ejercicio 20 min').label).toBe('Entrenamiento');
  });

  it('splits two activities joined by "y luego"', () => {
    const parts = parseWorkoutParts('corrí 20 minutos y luego 15 minutos de estiramientos');
    expect(parts.map((p) => [p.activity, p.minutes])).toEqual([
      ['run', 20],
      ['yoga', 15],
    ]);
    expect(parseWorkoutParts('una hora y 15 minutos de natación')).toHaveLength(1);
  });
});

describe('shopping, Cart Run and protein per dollar read Spanish lines', () => {
  it('puts Spanish items in the right aisle, the thing first', () => {
    expect(aisleOf('5 oz de pechuga de pollo')).toBe('protein');
    expect(aisleOf('1 taza de caldo de pollo')).toBe('pantry');
    expect(aisleOf('2 cdas de yogur griego')).toBe('dairy');
    expect(aisleOf('Frutos rojos congelados')).toBe('frozen');
    expect(aisleOf('Nueces')).toBe('pantry');
    expect(aisleOf('Limones')).toBe('produce');
    expect(aisleOf('1 cda de crema de cacahuate')).toBe('pantry');
    // English reads as before.
    expect(aisleOf('1 cup chicken broth')).toBe('pantry');
    expect(aisleOf('Greek yogurt with granola')).toBe('grains');
  });

  it('searches the store for the food alone', () => {
    expect(groceryQuery('5 oz de pechuga de pollo en tiras')).toBe('pechuga de pollo');
    expect(groceryQuery('1 lata (5 oz) de atún escurrido')).toBe('atún');
    expect(groceryQuery('1/2 taza de frijoles negros de lata, enjuagados')).toBe('frijoles negros de lata');
    expect(groceryQuery('Un puñado de espinaca baby')).toBe('espinaca baby');
    expect(groceryQuery('150 g chicken breast, sliced')).toBe('chicken breast');
  });

  it('prices Spanish lines like the English ones', () => {
    const pairs: [string, string][] = [
      ['5 oz chicken breast', '5 oz de pechuga de pollo'],
      ['1/2 cup black beans', '1/2 taza de frijoles negros'],
      ['1/2 cup rolled oats', 'media taza de avena en hojuelas'],
      ['2 tbsp peanut butter', '2 cdas de crema de cacahuate'],
      ['1 scoop (30 g) whey protein', '1 medida (30 g) de proteína whey'],
      ['2 eggs', 'dos huevos'],
    ];
    for (const [en, es] of pairs) {
      const a = priceLine(en);
      const b = priceLine(es);
      expect(b.key).toBe(a.key);
      expect(b.costUsd).toBeCloseTo(a.costUsd, 2);
      expect(b.proteinG).toBeCloseTo(a.proteinG, 1);
    }
  });

  it('prices a built-in recipe the same in either language', () => {
    const recipe = RECIPES[0];
    const before = dishValue(recipe);
    setContentLanguage('es');
    expect(dishValue(recipe)).toEqual(before);
  });
});

describe('what the app learns from Spanish meals', () => {
  let n = 0;
  const meal = (foodName: string, day: number): MealRecord => ({
    id: `m${++n}`,
    foodName,
    portion: '1',
    servings: 1,
    caloriesPerServing: 500,
    proteinGPerServing: 30,
    proteinGAtLog: 30,
    isEstimate: true,
    source: 'search',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: `2026-11-${String(day).padStart(2, '0')}T18:00:00.000Z`,
    timezone: 'America/Mexico_City',
  });

  it('learns the proteins and styles', () => {
    const meals = Array.from({ length: 8 }, (_, i) => [meal('Tacos de pollo con salsa', i + 1), meal('Huevos revueltos con jamón', i + 1)]).flat();
    const taste = learnTaste({ meals, workouts: [], cookbook: [], timeZone: 'America/Mexico_City' });
    expect(taste.proteins.map((p) => p.key)).toEqual(expect.arrayContaining(['chicken', 'eggs', 'pork']));
    expect(taste.styles.map((s) => s.key)).toContain('mexican');
  });

  it('spots a loved protein in Spanish, accents or not', () => {
    expect(mentionsProtein('Tacos de camarón', ['shrimp'])).toBe('shrimp');
    expect(mentionsProtein('ensalada de atun', ['tuna'])).toBe('tuna');
  });
});
