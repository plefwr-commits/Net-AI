import { portionInSpanish } from '@core/es/portions.ts';

describe('food list portions in Spanish', () => {
  it('turns household measures into Spanish ones', () => {
    expect(portionInSpanish('1 cup, chopped')).toBe('1 taza, en trozos');
    expect(portionInSpanish('2 slices')).toBe('2 rebanadas');
    expect(portionInSpanish('1 tbsp')).toBe('1 cda');
    expect(portionInSpanish('1 medium (7" to 7-7/8" long)')).toBe('1 mediano (7" a 7-7/8" de largo)');
    expect(portionInSpanish('1 cup (8 fl oz)')).toBe('1 taza (8 oz líq.)');
    expect(portionInSpanish('1 NLEA serving')).toBe('1 porción de etiqueta');
    expect(portionInSpanish('1 quarter chicken')).toBe('1 cuarto de pollo');
    expect(portionInSpanish('1 fruit without refuse')).toBe('1 fruta sin desperdicio');
  });

  it('leaves weights and words it does not know alone', () => {
    expect(portionInSpanish('100 g')).toBe('100 g');
    expect(portionInSpanish('3 oz')).toBe('3 oz');
    expect(portionInSpanish('1 arepa')).toBe('1 arepa');
  });
});
