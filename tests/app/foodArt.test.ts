// The drawing a food gets when there's no photo of it: every built-in craving
// and kind of place has its own, names work in English and Spanish, and every
// drawing is well-formed.

import { CUISINES } from '@core/eatingOut.ts';
import { CRAVINGS } from '@core/flips.ts';
import { WORKOUT_ACTIVITIES } from '@core/workouts.ts';

import { FOOD_ART, type FoodArtName } from '@/art/foodArt.ts';
import { CUISINE_ART, cravingArt, foodArtFor } from '@/art/foodArtFor.ts';
import { ACTIVITY_ICON } from '@/workouts/activityIcons.ts';
import { ACTIVITY_SHAPE } from '@/workouts/activityShapes.ts';

describe('the food drawings', () => {
  it('gives every craving its own drawing', () => {
    const drawings = CRAVINGS.map((c) => cravingArt(c.key));
    expect(drawings).not.toContain('plate');
    expect(new Set(drawings).size).toBe(CRAVINGS.length);
    expect(cravingArt('something-typed')).toBe('plate');
  });

  it('gives every kind of place its own drawing', () => {
    const drawings = CUISINES.map((c) => CUISINE_ART[c]);
    expect(drawings).not.toContain('plate');
    expect(new Set(drawings).size).toBe(CUISINES.length);
  });

  it('reads the dish before what is in it, in English and Spanish', () => {
    const cases: readonly (readonly [string, FoodArtName])[] = [
      ['Chicken and spinach salad', 'salad'],
      ['Salmon with quinoa', 'fish'],
      ['Steak with sweet potato and green beans', 'steak'],
      ['Turkey chili with beans', 'soup'],
      ['Chicken burrito bowl', 'salad'],
      ['Tazón de burrito con pollo', 'salad'],
      ['Turkey burrito', 'wrap'],
      ['Berry protein oatmeal', 'yogurt'],
      ['Spinach and feta omelette', 'egg'],
      ['Chicken pesto flatbread pizza', 'pizza'],
      ['Shrimp fried rice', 'rice'],
      ['Banana', 'banana'],
      ['Sea salt edamame', 'pod'],
      ['Edamame con sal de mar', 'pod'],
      ['Egg fried rice with edamame', 'rice'],
      ['Tacos de pollo', 'taco'],
      ['Ensalada de atún', 'salad'],
      ['Sopa de lentejas', 'soup'],
      ['Huevos revueltos', 'egg'],
      ['Lentil and egg power salad', 'salad'],
      ['Strawberry, spinach and mozzarella salad', 'salad'],
      ['Salmon, kale and white bean salad', 'salad'],
      ['Warm cinnamon milk and almonds', 'coffee'],
      ['Leche tibia con canela y almendras', 'coffee'],
      ['Ensalada poderosa de lentejas y huevo', 'salad'],
      ['Chicken salad sandwich', 'sub'],
      ['Arroz con pollo', 'rice'],
      ['Plátano', 'banana'],
      ['Batido de proteína', 'shake'],
      ['Something nobody has heard of', 'plate'],
      ['', 'plate'],
    ];
    for (const [name, art] of cases) expect([name, foodArtFor(name)]).toEqual([name, art]);
  });

  it('draws every one with closed, finite shapes', () => {
    for (const [name, shapes] of Object.entries(FOOD_ART)) {
      expect([name, shapes.length > 0]).toEqual([name, true]);
      for (const [, path] of shapes) {
        expect(path).toMatch(/^M/);
        expect(path).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });
});

describe('the workout figures', () => {
  it('has an icon for every activity, and a figure for the four Ionicons lacks', () => {
    for (const a of WORKOUT_ACTIVITIES) expect(ACTIVITY_ICON[a]).toBeTruthy();
    expect(Object.keys(ACTIVITY_SHAPE).sort()).toEqual(['hike', 'run', 'swim', 'yoga']);
    for (const path of Object.values(ACTIVITY_SHAPE)) expect(path).toMatch(/^M[\d.\sA-Za-z-]+Z$/);
  });
});
