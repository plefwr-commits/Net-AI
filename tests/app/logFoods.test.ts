import { setContentLanguage } from '@core/contentLanguage.ts';

import { aiPlantBits, foodFromSearchRow, fromBarcode, fromPhotoGuess, fromSearchResult } from '@/log/foods.ts';
import { fitWithin } from '@/log/resize.ts';

describe('photo resize before upload', () => {
  it('limits the longest side to 1024 px, keeping the shape', () => {
    // Strictly one side: the web version of the photo library fails on a null one.
    expect(fitWithin(4032, 3024)).toStrictEqual({ width: 1024 });
    expect(fitWithin(3024, 4032)).toStrictEqual({ height: 1024 });
    expect(fitWithin(800, 600)).toBeNull();
    expect(fitWithin(1024, 1024)).toBeNull();
  });
});

describe('confirm items', () => {
  it('turns a search result into household portions with per-portion numbers', () => {
    const item = fromSearchResult({
      id: 173944,
      name: 'Banana',
      kcalPer100g: 89,
      proteinGPer100g: 1.1,
      portions: [
        { label: '1 medium (7" to 7-7/8" long)', grams: 118 },
        { label: '100 g', grams: 100 },
      ],
    });
    expect(item).toEqual({
      name: 'Banana',
      source: 'search',
      isEstimate: false,
      portions: [
        { label: '1 medium (7" to 7-7/8" long)', caloriesPerServing: 105, proteinGPerServing: 1.3 },
        { label: '100 g', caloriesPerServing: 89, proteinGPerServing: 1.1 },
      ],
    });
  });

  it('reads a food list row, with the Spanish name in Spanish and world dishes marked as estimates (Stage 53)', () => {
    const row = { id: 9100001, name: 'Arepa with cheese', name_es: 'Arepa con queso', kcal_per_100g: 265, protein_g_per_100g: 9, portions: [{ label: '1 arepa', grams: 140 }], data_source: 'net_ai_world' };
    expect(foodFromSearchRow(row, false)).toEqual({ id: 9100001, name: 'Arepa with cheese', kcalPer100g: 265, proteinGPer100g: 9, portions: [{ label: '1 arepa', grams: 140 }], estimate: true });
    expect(foodFromSearchRow(row, true).name).toBe('Arepa con queso');
    expect(fromSearchResult(foodFromSearchRow(row, false)).isEstimate).toBe(true);
    const usda = foodFromSearchRow({ ...row, id: 173944, name: 'Banana', name_es: null, portions: null, data_source: 'usda_sr_legacy' }, true);
    expect(usda).toMatchObject({ name: 'Banana', portions: [], estimate: false });
    expect(fromSearchResult(usda).isEstimate).toBe(false);
  });

  it('shows food list portions in Spanish when the app is in Spanish', () => {
    setContentLanguage('es');
    try {
      const item = fromSearchResult({ id: 1, name: 'Plátano', kcalPer100g: 89, proteinGPer100g: 1.1, portions: [{ label: '1 cup, sliced', grams: 150 }] });
      expect(item.portions.map((p) => p.label)).toEqual(['1 taza, en rebanadas']);
    } finally {
      setContentLanguage('en');
    }
  });

  it('marks photo guesses as estimates, and barcode products as not', () => {
    expect(fromPhotoGuess({ food_name: 'Burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42, fiber_g: 12, plants: ['black bean'] })).toMatchObject({
      source: 'photo',
      isEstimate: true,
    });
    expect(fromBarcode({ name: 'Protein bar', portion: '1 bar (60 g)', caloriesPerServing: 230, proteinGPerServing: 20 })).toMatchObject({
      source: 'barcode',
      isEstimate: false,
    });
  });
});

describe('fiber and plants (Stage 43)', () => {
  it('carries Claude fiber and plants on a photo guess', () => {
    const item = fromPhotoGuess({ food_name: 'Burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42, fiber_g: 12.5, plants: ['black bean', 'brown rice', ' '] });
    expect(item.plants).toEqual(['black bean', 'brown rice']);
    expect(item.portions[0].fiberGPerServing).toBe(12.5);
  });

  it('leaves them out when an older server did not send them', () => {
    const old = { food_name: 'Burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42 } as unknown as Parameters<typeof fromPhotoGuess>[0];
    const item = fromPhotoGuess(old);
    expect(item).not.toHaveProperty('plants');
    expect(item.portions[0]).not.toHaveProperty('fiberGPerServing');
    expect(aiPlantBits({ fiber_g: -1, plants: 'beans' })).toEqual({});
  });

  it('carries package fiber on a barcode product', () => {
    expect(fromBarcode({ name: 'Bran flakes', portion: '1 cup', caloriesPerServing: 120, proteinGPerServing: 4, fiberGPerServing: 7 }).portions[0].fiberGPerServing).toBe(7);
  });
});
