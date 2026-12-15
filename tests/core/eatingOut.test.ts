import { findBannedAiPhraseDeep } from '@core/aiText.ts';
import { CUISINES, cleanPlace, cuisineFor, EATING_OUT_GUIDE, type EatingPrefs, guidePicks, lineName, lineTotals, type OrderLine, orderTotals, placeIn, placeKey } from '@core/eatingOut.ts';

const anyone: EatingPrefs = { diet: 'any', avoid: [] };

describe('the built-in eating out guide', () => {
  it('knows a place by its name, a chain or a dish', () => {
    expect(cuisineFor('Chipotle')).toBe('mexican');
    expect(cuisineFor('the taco truck')).toBe('mexican');
    expect(cuisineFor('Wendy’s')).toBe('burgers');
    expect(cuisineFor("Domino's")).toBe('pizza');
    expect(cuisineFor('Sushi place downtown')).toBe('japanese');
    expect(cuisineFor('PF Changs')).toBe('chinese');
    expect(cuisineFor('Taj curry house')).toBe('indian');
    expect(cuisineFor('the Thai place on 5th')).toBe('thai');
    expect(cuisineFor('Olive Garden')).toBe('italian');
    expect(cuisineFor('Texas Roadhouse')).toBe('steakhouse');
    expect(cuisineFor('IHOP')).toBe('breakfast');
    expect(cuisineFor('Pita Pit')).toBe('mediterranean');
    expect(cuisineFor('Jersey Mikes')).toBe('sandwiches');
    expect(cuisineFor('Chick-fil-A')).toBe('chicken');
    expect(cuisineFor('Starbucks')).toBe('coffee');
    expect(cuisineFor('Sweetgreen')).toBe('bowls');
    expect(cuisineFor("Dickey's BBQ")).toBe('bbq');
    // Stage 53 part 3: more of the world's kitchens.
    expect(cuisineFor('Korean BBQ')).toBe('korean');
    expect(cuisineFor('Bonchon')).toBe('korean');
    expect(cuisineFor('the pho place')).toBe('vietnamese');
    expect(cuisineFor('banh mi shop')).toBe('vietnamese');
    expect(cuisineFor('a Jamaican spot')).toBe('caribbean');
    expect(cuisineFor('Cuban bakery')).toBe('caribbean');
    expect(cuisineFor('Peruvian chicken place')).toBe('latin');
    expect(cuisineFor('pupuseria')).toBe('latin');
    expect(cuisineFor("Joe's")).toBeNull();
  });

  it('covers 20 kinds of places, five orders each, with honest numbers and words', () => {
    expect(EATING_OUT_GUIDE.map((g) => g.key)).toEqual([...CUISINES]);
    for (const g of EATING_OUT_GUIDE) {
      expect(g.picks).toHaveLength(5);
      expect(new Set(g.picks.map((p) => p.key)).size).toBe(5);
      for (const p of g.picks) {
        expect(p.proteinG * 4).toBeLessThanOrEqual(p.calories + 20);
        expect(p.why.length).toBeLessThanOrEqual(50);
        expect(p.powerUps.length).toBeGreaterThan(0);
        for (const u of p.powerUps) {
          expect(u.proteinG).toBeGreaterThan(0);
          expect(u.proteinG * 4).toBeLessThanOrEqual(u.calories + 20);
        }
        const words = JSON.stringify(p);
        expect(findBannedAiPhraseDeep(p)).toBeNull();
        expect(words).not.toMatch(/[—\u{1F300}-\u{1FAFF}]/u);
        expect(words).not.toMatch(/\b(light|lighter|skinny|less|skip|guilt|cheat|low.?cal)/i);
      }
    }
  });

  it('puts the most protein first, every time', () => {
    for (const c of CUISINES) {
      const picks = guidePicks(c, anyone);
      expect(picks).toHaveLength(5);
      expect(picks.map((p) => p.proteinG)).toEqual([...picks.map((p) => p.proteinG)].sort((a, b) => b - a));
    }
    expect(guidePicks('mexican', anyone)[0].name).toBe('Chicken fajitas');
  });

  it('only shows orders and power-ups that fit how they eat', () => {
    const vegan = guidePicks('mexican', { diet: 'vegan', avoid: [] });
    expect(vegan.map((p) => p.name)).toEqual(['Sofritas tofu bowl']);
    expect(vegan[0].powerUps.map((u) => u.name)).toEqual(['Double sofritas', 'Extra black beans']);

    const vegetarian = guidePicks('mexican', { diet: 'vegetarian', avoid: [] });
    expect(vegetarian.map((p) => p.name)).toEqual(['Bean and cheese burrito', 'Sofritas tofu bowl']);

    const noDairy = guidePicks('mexican', { diet: 'any', avoid: ['dairy'] });
    expect(noDairy.some((p) => p.name === 'Bean and cheese burrito')).toBe(false);
    expect(noDairy.flatMap((p) => p.powerUps).some((u) => u.key === 'cheese')).toBe(false);

    const pescatarian = guidePicks('japanese', { diet: 'pescatarian', avoid: [] });
    expect(pescatarian.map((p) => p.name)).toEqual(['Salmon sashimi', 'Spicy tuna roll and edamame', 'Tofu teriyaki bowl']);
    expect(guidePicks('chicken', { diet: 'vegetarian', avoid: [] })).toEqual([]);
  });

  it('keeps kosher, halal and keto', () => {
    const kosher = guidePicks('mexican', { diet: 'any', avoid: [], practices: ['kosher'] });
    const bowl = kosher.find((p) => p.name === 'Chicken burrito bowl')!;
    // No cheese on chicken.
    expect(bowl.powerUps.map((u) => u.key)).toEqual(['double-chicken']);
    expect(guidePicks('italian', { diet: 'any', avoid: [], practices: ['kosher'] }).some((p) => p.name.includes('parmesan') && !p.name.includes('Eggplant'))).toBe(false);

    const halal = guidePicks('bbq', { diet: 'any', avoid: [], practices: ['halal'] });
    expect(halal.map((p) => p.name)).toEqual(['Smoked half chicken', 'Sliced brisket', 'Smoked turkey plate']);

    const keto = guidePicks('mexican', { diet: 'any', avoid: [], practices: ['keto'] });
    expect(keto.every((p) => !/bowl|burrito|fajitas|tacos/i.test(p.name))).toBe(true);
  });
});

describe('the order', () => {
  const bowl = guidePicks('mexican', anyone).find((p) => p.name === 'Chicken burrito bowl')!;
  const tacos = guidePicks('mexican', anyone).find((p) => p.name === 'Steak tacos')!;

  it('adds power-ups to a line and lines to an order', () => {
    const line: OrderLine = { pick: bowl, powerUps: ['double-chicken', 'cheese'] };
    expect(lineTotals(line)).toEqual({ proteinG: 46 + 32 + 6, calories: 620 + 180 + 100 });
    expect(orderTotals([line, { pick: tacos, powerUps: [] }])).toEqual({ proteinG: 84 + 36, calories: 900 + 570 });
    expect(orderTotals([])).toEqual({ proteinG: 0, calories: 0 });
  });

  it('names the meal with what was added', () => {
    expect(lineName({ pick: bowl, powerUps: [] })).toBe('Chicken burrito bowl');
    expect(lineName({ pick: bowl, powerUps: ['double-chicken'] })).toBe('Chicken burrito bowl with double chicken');
    expect(lineName({ pick: bowl, powerUps: ['double-chicken', 'cheese'] })).toBe('Chicken burrito bowl with double chicken and cheese');
    expect(lineName({ pick: { ...bowl, powerUps: [...bowl.powerUps, { key: 'egg', name: 'Add an egg', adds: 'an egg', proteinG: 6, calories: 80 }] }, powerUps: ['double-chicken', 'cheese', 'egg'] })).toBe(
      'Chicken burrito bowl with double chicken, cheese and an egg',
    );
  });
});

describe('place names', () => {
  it('tidies what was typed', () => {
    expect(cleanPlace('  Chipotle \n on 5th ')).toBe('Chipotle on 5th');
    expect(cleanPlace('1234')).toBeNull();
    expect(cleanPlace('')).toBeNull();
    expect(cleanPlace(42)).toBeNull();
    expect(cleanPlace('x'.repeat(80))).toHaveLength(60);
  });

  it('matches the same place however it is typed', () => {
    expect(placeKey("Domino's")).toBe(placeKey('dominos '));
    expect(placeKey('Chick-fil-A')).toBe('chick fil a');
  });

  it('finds the place named in a message to the coach', () => {
    expect(placeIn('What should I get at Chipotle?')).toBe('Chipotle');
    expect(placeIn('what do i order at the thai place tonight')).toBe('Thai Place');
    expect(placeIn("eating at mcdonald's for lunch")).toBe("Mcdonald's");
    expect(placeIn('What’s good at Five Guys, is the burger ok?')).toBe('Five Guys');
    expect(placeIn('Getting food from Panda Express with friends')).toBe('Panda Express');
    expect(placeIn('lunch at Sweetgreen!')).toBe('Sweetgreen');
    expect(placeIn('what should I eat at a restaurant')).toBeNull();
    expect(placeIn('ordering from the drive thru')).toBeNull();
    expect(placeIn("I'm eating at my mom's house")).toBeNull();
    expect(placeIn('eating out tonight')).toBeNull();
    expect(placeIn('at work')).toBeNull();
    expect(placeIn('what do I get at the place by the beach near my old school')).toBeNull();
  });
});
