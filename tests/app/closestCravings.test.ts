import { CRAVINGS } from '@core/flips.ts';

import { closestCravings } from '@/swap/closest.ts';

const near = (typed: string) => closestCravings(typed, CRAVINGS).map((c) => c.key);

describe('the cravings nearest to a typed one', () => {
  it('are the same kind of food, in English and Spanish', () => {
    expect(near('tiramisu')).toEqual(['cake', 'chocolate', 'cookies']);
    expect(near('gummy bears')).toEqual(['chocolate', 'cookies', 'ice-cream']);
    expect(near('lasagna')).toEqual(['mac', 'pizza', 'pad-thai']);
    expect(near('philly cheesesteak sandwich')[0]).toBe('burger');
    expect(near('sushi')).toEqual(['ramen', 'orange-chicken', 'pad-thai']);
    expect(near('gomitas')).toEqual(['chocolate', 'cookies', 'ice-cream']);
    expect(near('tacos al pastor')).toEqual(['nachos', 'empanadas', 'burger']);
  });

  it('always has three different ones, even for something it can’t place, and only from what suits them', () => {
    expect(new Set(near('xyzzy')).size).toBe(3);
    const few = CRAVINGS.filter((c) => c.key !== 'cake');
    expect(closestCravings('tiramisu', few).map((c) => c.key)).not.toContain('cake');
  });
});
