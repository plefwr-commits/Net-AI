// Home's rings make room for the one main button under them.

import { heroDiameter } from '@/home/heroSize.ts';
import { size } from '@/theme/tokens.ts';

describe('heroDiameter', () => {
  it('draws the rings full size on a normal phone', () => {
    expect(heroDiameter(844)).toBe(size.rings);
    expect(heroDiameter(932)).toBe(size.rings);
  });

  it('shrinks them on a short screen, like a phone browser with its bars', () => {
    const d = heroDiameter(664);
    expect(d).toBeLessThan(size.rings);
    expect(d).toBeGreaterThan(size.ringsMin);
  });

  it('never shrinks them past the point the numbers fit', () => {
    expect(heroDiameter(480)).toBe(size.ringsMin);
  });
});
