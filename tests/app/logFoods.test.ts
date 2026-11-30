import { fromBarcode, fromPhotoGuess, fromSearchResult } from '@/log/foods.ts';
import { fitWithin } from '@/log/resize.ts';

describe('photo resize before upload', () => {
  it('limits the longest side to 1024 px, keeping the shape', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1024, height: null });
    expect(fitWithin(3024, 4032)).toEqual({ width: null, height: 1024 });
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

  it('marks photo guesses as estimates, and barcode products as not', () => {
    expect(fromPhotoGuess({ food_name: 'Burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42 })).toMatchObject({
      source: 'photo',
      isEstimate: true,
    });
    expect(fromBarcode({ name: 'Protein bar', portion: '1 bar (60 g)', caloriesPerServing: 230, proteinGPerServing: 20 })).toMatchObject({
      source: 'barcode',
      isEstimate: false,
    });
  });
});
