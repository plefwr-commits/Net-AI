import { isBarcode, parseOpenFoodFacts } from '@core/openFoodFacts.ts';

// Shaped like a real Open Food Facts v2 response (product 737628064502).
const noodleKit = {
  status: 1,
  status_verbose: 'product found',
  product: {
    product_name: 'Thai peanut noodle kit includes stir-fry rice noodles & thai peanut seasoning',
    brands: 'Simply Asia, Thai Kitchen',
    serving_size: '0.333 PACKAGE (52 g)',
    serving_quantity: 52,
    nutriments: {
      'energy-kcal_100g': 385,
      'energy-kcal_serving': 200,
      'energy-kj_100g': 1672.82,
      proteins_100g: 9.62,
      proteins_serving: 5,
    },
  },
};

describe('Open Food Facts barcode results', () => {
  it('uses the package serving when it has one', () => {
    expect(parseOpenFoodFacts(noodleKit)).toEqual({
      name: 'Thai peanut noodle kit includes stir-fry rice noodles & thai peanut seasoning (Simply Asia)',
      portion: '0.333 PACKAGE (52 g)',
      caloriesPerServing: 200,
      proteinGPerServing: 5,
    });
  });

  it('works out the serving from per-100 g values when needed', () => {
    const product = { ...noodleKit.product, nutriments: { 'energy-kcal_100g': 400, proteins_100g: 10 } };
    expect(parseOpenFoodFacts({ status: 1, product })).toMatchObject({ caloriesPerServing: 208, proteinGPerServing: 5.2 });
  });

  it('falls back to 100 g without a serving size, and converts kJ', () => {
    const product = { product_name: 'Oat drink', nutriments: { 'energy-kj_100g': 192, proteins_100g: 1 } };
    expect(parseOpenFoodFacts({ status: 1, product })).toEqual({
      name: 'Oat drink',
      portion: '100 g',
      caloriesPerServing: 46,
      proteinGPerServing: 1,
    });
  });

  it('treats a missing product, or one without energy, as not found (so search takes over)', () => {
    expect(parseOpenFoodFacts({ status: 0, status_verbose: 'no code or invalid code' })).toBeNull();
    expect(parseOpenFoodFacts({ status: 1, product: { product_name: 'Mystery', nutriments: { proteins_100g: 3 } } })).toBeNull();
    expect(parseOpenFoodFacts({ status: 1, product: { nutriments: { 'energy-kcal_100g': 100 } } })).toBeNull();
    expect(parseOpenFoodFacts(null)).toBeNull();
  });

  it('accepts only real barcode shapes', () => {
    expect(isBarcode('737628064502')).toBe(true);
    expect(isBarcode('5000159407236')).toBe(true);
    expect(isBarcode('https://example.com')).toBe(false);
    expect(isBarcode('1234')).toBe(false);
  });
});
