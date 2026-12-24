// The confirm step's numbers: a bigger or smaller plate, the name and numbers
// typed over the scan's, and what the phone remembers of a logged plate.

import { chosenPortion, type ConfirmItem, FIRST_CHOICE, fromFix, fromPhotoGuess, plateLogged, withDetails } from '@/log/foods.ts';

const guess = { food_name: 'Burrito bowl', portion: '1 bowl, about 450 g', calories: 650, protein_g: 42, fiber_g: 12, plants: ['black bean'] };
const scanned = fromPhotoGuess(guess, true);
const rice: ConfirmItem = { name: 'White rice', source: 'search', isEstimate: false, portions: [{ label: '1 cup', caloriesPerServing: 205, proteinGPerServing: 4.3 }] };

describe('a bigger plate', () => {
  it('moves the portion and every number together', () => {
    expect(chosenPortion(scanned, FIRST_CHOICE)).toEqual(scanned.portions[0]);
    expect(chosenPortion(scanned, { ...FIRST_CHOICE, size: 1.5 })).toEqual({ label: '1 bowl, about 680 g', caloriesPerServing: 975, proteinGPerServing: 63, fiberGPerServing: 18 });
  });
});

describe('typing over the scan', () => {
  it('changes nothing when nothing was typed', () => {
    expect(withDetails(scanned, FIRST_CHOICE, { name: 'Burrito bowl', calories: 650, proteinG: 42 })).toEqual({ item: scanned, choice: FIRST_CHOICE });
    expect(withDetails(scanned, FIRST_CHOICE, { name: '  ', calories: 650, proteinG: 42 }).item).toBe(scanned);
  });

  it('takes their numbers as they are, for the plate at the size it was', () => {
    const { item, choice } = withDetails(scanned, { ...FIRST_CHOICE, size: 1.25, servings: 0.5 }, { name: 'Burrito bowl', calories: 700, proteinG: 45 });
    expect(item).toMatchObject({ isEstimate: false, plants: ['black bean'], portions: [{ label: '1 bowl, about 560 g', caloriesPerServing: 700, proteinGPerServing: 45, fiberGPerServing: 15 }] });
    expect(item.own).toBeUndefined();
    expect(choice).toEqual({ portionIndex: 0, servings: 0.5, size: 1 }); // half of it is still half
  });

  it('keeps the estimate when only the name changes, and drops the plants of another dish', () => {
    const { item } = withDetails(scanned, FIRST_CHOICE, { name: 'Lentil dal', calories: 650, proteinG: 42 });
    expect(item).toMatchObject({ name: 'Lentil dal', isEstimate: true });
    expect(item.plants).toBeUndefined();
    expect(item.portions[0].fiberGPerServing).toBeUndefined();
    // The same dish written another way keeps them.
    expect(withDetails(scanned, FIRST_CHOICE, { name: 'Homemade burrito bowl', calories: 650, proteinG: 42 }).item.plants).toEqual(['black bean']);
  });
});

describe('what the phone remembers of it', () => {
  it('keeps the plate, not how much of it they had', () => {
    expect(plateLogged(scanned, { ...FIRST_CHOICE, servings: 0.5, size: 1.25 })).toEqual({
      own: true,
      name: 'Burrito bowl',
      portion: '1 bowl, about 450 g',
      calories: 650,
      proteinG: 42,
      fiberG: 12,
      plants: ['black bean'],
      isEstimate: true,
      size: 1.25,
    });
  });

  it('keeps the whole amount of a food picked from the search', () => {
    expect(plateLogged(rice, { ...FIRST_CHOICE, servings: 1.5 })).toMatchObject({ own: false, name: 'White rice', portion: '1 1/2 x 1 cup', calories: 308, proteinG: 6.5, size: 1 });
  });

  it('comes back as the same thing to log', () => {
    const { own, ...logged } = plateLogged(rice, { ...FIRST_CHOICE, servings: 1.5 });
    expect(own).toBe(false);
    expect(fromFix({ kind: 'food', seen: 'Quinoa', seenCalories: 220, at: '2026-11-30T18:00:00.000Z', ...logged })).toEqual({
      name: 'White rice',
      source: 'photo',
      isEstimate: false,
      portions: [{ label: '1 1/2 x 1 cup', caloriesPerServing: 308, proteinGPerServing: 6.5 }],
    });
  });
});
