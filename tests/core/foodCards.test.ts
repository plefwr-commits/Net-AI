import { addDays } from '@core/days.ts';
import { CARD_KEYS, cardFor, type CardKey, CARDS_PER_ROW, cardSet, cardsHeld, type CardTaste, collection, isCard } from '@core/foodCards.ts';

const anyone: CardTaste = { diet: 'any', avoid: [], practices: [], expecting: false };

describe('food cards (Rewards)', () => {
  it('gives everyone whole rows of cards they could eat', () => {
    const tastes: CardTaste[] = [
      anyone,
      { ...anyone, expecting: true },
      { ...anyone, diet: 'vegetarian' },
      { ...anyone, diet: 'vegan' },
      { ...anyone, diet: 'vegan', avoid: ['gluten', 'nuts', 'soy'], expecting: true },
      { ...anyone, avoid: ['dairy', 'gluten', 'eggs', 'fish', 'shellfish', 'nuts'] },
      { ...anyone, practices: ['halal'] },
    ];
    for (const taste of tastes) {
      const set = cardSet(taste);
      expect(set.length % CARDS_PER_ROW).toBe(0);
      expect(set.length).toBeGreaterThanOrEqual(9);
      expect(new Set(set).size).toBe(set.length);
    }
    expect(cardSet(anyone)).toHaveLength(27);
    for (const meat of ['beef', 'chicken', 'salmon'] as CardKey[]) expect(cardSet({ ...anyone, diet: 'vegetarian' })).not.toContain(meat);
    for (const animal of ['beef', 'egg', 'yogurt', 'agedCheese'] as CardKey[]) expect(cardSet({ ...anyone, diet: 'vegan' })).not.toContain(animal);
    expect(cardSet({ ...anyone, avoid: ['nuts'] })).not.toContain('peanuts');
    for (const wheat of ['pasta', 'wholeGrainBread'] as CardKey[]) expect(cardSet({ ...anyone, avoid: ['gluten'] })).not.toContain(wheat);
  });

  it('finds a new card every day until they have them all, then brings back the oldest', () => {
    const set = cardSet(anyone);
    const opened: { date: string; card: CardKey }[] = [];
    for (let i = 0; i < set.length; i++) {
      const date = addDays('2026-11-30', i);
      const { card, isNew } = cardFor({ date, set, opened });
      expect(isNew).toBe(true);
      expect(opened.map((o) => o.card)).not.toContain(card);
      opened.push({ date, card });
    }
    expect(collection(set, opened)).toEqual({ held: cardsHeld(opened), total: 27 });
    expect(cardsHeld(opened)).toHaveLength(27);
    expect(cardsHeld(opened)[0]).toBe(opened[26].card);
    expect(cardFor({ date: '2027-01-20', set, opened })).toEqual({ card: opened[0].card, isNew: false });
    expect(cardFor({ date: '2027-01-21', set, opened: [...opened, { date: '2027-01-20', card: opened[0].card }] })).toEqual({ card: opened[1].card, isNew: false });
  });

  it('keeps a card from before a change of diet, and counts it', () => {
    const vegan = cardSet({ ...anyone, diet: 'vegan' });
    expect(collection(vegan, [{ date: '2026-11-30', card: 'beef' }])).toEqual({ held: ['beef'], total: vegan.length + 1 });
  });

  it('knows its own cards', () => {
    expect(CARD_KEYS.every(isCard)).toBe(true);
    expect(isCard('gold bar')).toBe(false);
  });
});
