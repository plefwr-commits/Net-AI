import { dishSlug } from '@core/dishName.ts';

describe("a dish's short name", () => {
  it('is the same however the name is typed', () => {
    expect(dishSlug('Chicken pesto flatbread pizza')).toBe('chicken-pesto-flatbread-pizza');
    expect(dishSlug('  chicken  PESTO flatbread-pizza! ')).toBe('chicken-pesto-flatbread-pizza');
    expect(dishSlug('Crème brûlée & berries')).toBe('creme-brulee-and-berries');
    expect(dishSlug('Plátano con crema de cacahuate')).toBe('platano-con-crema-de-cacahuate');
  });

  it('is null when there is nothing to name, and never too long', () => {
    expect(dishSlug('')).toBeNull();
    expect(dishSlug('?')).toBeNull();
    expect(dishSlug('é')).toBeNull();
    expect((dishSlug('very long dish name '.repeat(20)) as string).length).toBeLessThanOrEqual(80);
  });
});
