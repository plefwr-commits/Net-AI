import { scaledPortion } from '@/voice/voiceAmount.ts';

describe('the amount on a Talk to log card', () => {
  it('multiplies the count instead of saying "1 1/2 x 2 large"', () => {
    expect(scaledPortion('2 large', 1.5)).toEqual({ count: 3, unit: 'large' });
    expect(scaledPortion('2 slices', 2)).toEqual({ count: 4, unit: 'slices' });
    expect(scaledPortion('3 large', 0.25)).toEqual({ count: 0.75, unit: 'large' });
  });

  it('makes the word plural or single when the count crosses one', () => {
    expect(scaledPortion('1 slice', 2)).toEqual({ count: 2, unit: 'slices' });
    expect(scaledPortion('1 sandwich', 2)).toEqual({ count: 2, unit: 'sandwiches' });
    expect(scaledPortion('1 patty', 2)).toEqual({ count: 2, unit: 'patties' });
    expect(scaledPortion('2 slices', 0.5)).toEqual({ count: 1, unit: 'slice' });
    expect(scaledPortion('2 patties', 0.5)).toEqual({ count: 1, unit: 'patty' });
    expect(scaledPortion('1 large', 2)).toEqual({ count: 2, unit: 'large' });
    expect(scaledPortion('1 slice', 0.5)).toEqual({ count: 0.5, unit: 'slice' });
  });

  it('keeps weights and spoons as they are, in whole grams', () => {
    expect(scaledPortion('12 fl oz', 1.5)).toEqual({ count: 18, unit: 'fl oz' });
    expect(scaledPortion('150 g', 1.25)).toEqual({ count: 188, unit: 'g' });
    expect(scaledPortion('1 tbsp', 3)).toEqual({ count: 3, unit: 'tbsp' });
  });

  it('gives up when it cannot say it cleanly', () => {
    expect(scaledPortion('1 large egg', 2)).toBeNull();
    expect(scaledPortion('1 cup (240 ml)', 2)).toBeNull();
    expect(scaledPortion('a handful', 2)).toBeNull();
    expect(scaledPortion('1.5 cups', 0.25)).toBeNull();
    expect(scaledPortion('2 large', 0)).toBeNull();
  });
});
