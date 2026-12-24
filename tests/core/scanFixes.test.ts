// The photo scan remembers what someone fixed: which scans count as the same
// dish, what is kept, and what bigger and smaller do to a plate.

import {
  cleanFix,
  dishWords,
  findFix,
  joinFixes,
  MAX_SCAN_FIXES,
  nextSize,
  sameDish,
  type ScanFix,
  type ScanLogged,
  sizedLabel,
  sizedNumbers,
  SIZE_STEPS,
  withLoggedScan,
  withoutFix,
} from '@core/scanFixes.ts';
import { SERVING_STEPS } from '@core/meals.ts';

const AT = '2026-11-30T18:00:00.000Z';
const dal: ScanLogged = { own: false, name: 'Lentil dal', portion: '1 bowl', calories: 380, proteinG: 18, fiberG: 12, plants: ['lentil'], isEstimate: true, size: 1 };
const own = (size: ScanLogged['size']): ScanLogged => ({ ...dal, own: true, name: 'Oatmeal', size });
const curry = { name: 'Chicken curry', calories: 520 };
const oats = { name: 'Oatmeal', calories: 300 };

describe('the same dish', () => {
  it('ignores case, accents, plurals, order and filler words', () => {
    expect(sameDish('Chicken Burrito Bowl', 'chicken burrito bowls')).toBe(true);
    expect(sameDish('Tacos de pollo', 'tacos con pollo')).toBe(true);
    expect(sameDish('Atún fresco', 'atun')).toBe(true);
    expect(sameDish('Rice and beans', 'Beans with rice')).toBe(true);
    expect(dishWords('Yogurt with the berries')).toEqual(['berrie', 'yogurt']);
  });

  it('keeps different dishes apart', () => {
    expect(sameDish('Chicken curry', 'Beef curry')).toBe(false);
    expect(sameDish('Chicken salad', 'Caesar chicken salad')).toBe(false);
    expect(sameDish('Glass of milk', 'Glass')).toBe(false);
    expect(sameDish('', '')).toBe(false);
    expect(sameDish('With and of', 'The')).toBe(false);
  });
});

describe('finding a fix', () => {
  const list = (read: { name: string; calories: number }, logged: ScanLogged) => withLoggedScan([], read, logged, AT);

  it('finds another food by what the scan called it, whatever numbers it reads', () => {
    const fixes = list(curry, dal);
    expect(findFix(fixes, { name: 'chicken curry', calories: 520 })).toMatchObject({ kind: 'food', name: 'Lentil dal', seen: 'Chicken curry' });
    expect(findFix(fixes, { name: 'Chicken Curry', calories: 1100 })).toMatchObject({ name: 'Lentil dal' });
    expect(findFix(fixes, { name: 'Beef curry', calories: 520 })).toBeNull();
    expect(findFix([], curry)).toBeNull();
  });

  it('uses their own numbers for the same dish only when the plate is about as big', () => {
    const fixes = list(oats, { ...dal, name: 'Oatmeal', calories: 410, proteinG: 30, isEstimate: false });
    expect(findFix(fixes, { name: 'Oatmeal', calories: 330 })).toMatchObject({ calories: 410 });
    expect(findFix(fixes, { name: 'Oatmeal', calories: 620 })).toBeNull();
  });

  it('sets the size again on any plate of the same dish', () => {
    const fixes = list(oats, own(1.25));
    expect(findFix(fixes, { name: 'Oatmeal', calories: 620 })).toMatchObject({ kind: 'size', size: 1.25 });
  });

  it('allows one harmless extra word in a longer name with about the same numbers', () => {
    const fixes = list({ name: 'Chicken burrito bowl', calories: 650 }, dal);
    expect(findFix(fixes, { name: 'Chicken burrito rice bowl', calories: 640 })).not.toBeNull();
    expect(findFix(fixes, { name: 'Chicken burrito rice bowl', calories: 1200 })).toBeNull(); // a very different plate
    expect(findFix(fixes, { name: 'Fried chicken burrito bowl', calories: 650 })).toBeNull(); // a word that tells
    expect(findFix(fixes, { name: 'Chicken shrimp burrito bowl', calories: 650 })).toBeNull();
    expect(findFix(fixes, { name: 'Chicken burrito rice bean bowl', calories: 650 })).toBeNull(); // two words more
    expect(findFix(fixes, { name: 'Burrito bowl', calories: 650 })).toBeNull();
    // Short names never stretch.
    expect(findFix(list(curry, dal), { name: 'Chicken curry noodle', calories: 520 })).toBeNull();
  });

  it('prefers the exact name to one that is almost it', () => {
    let fixes = withLoggedScan([], { name: 'Chicken burrito rice bowl', calories: 650 }, { ...dal, name: 'Tofu bowl' }, AT);
    fixes = withLoggedScan(fixes, { name: 'Chicken burrito bowl', calories: 650 }, { ...dal, name: 'Pork bowl' }, AT);
    expect(findFix(fixes, { name: 'Chicken burrito rice bowl', calories: 650 })).toMatchObject({ name: 'Tofu bowl' });
  });
});

describe('remembering what was logged', () => {
  it('keeps nothing when the scan was right', () => {
    expect(withLoggedScan([], oats, own(1), AT)).toEqual([]);
  });

  it('keeps a size, and lets the last answer win', () => {
    const bigger = withLoggedScan([], oats, own(1.5), AT);
    expect(bigger).toEqual([{ kind: 'size', seen: 'Oatmeal', seenCalories: 300, at: AT, size: 1.5 }]);
    expect(withLoggedScan(bigger, { name: 'oatmeal', calories: 310 }, own(1.25), AT)).toEqual([{ kind: 'size', seen: 'oatmeal', seenCalories: 310, at: AT, size: 1.25 }]);
  });

  it('forgets a fix once the scan is right as it is', () => {
    const fixes = withLoggedScan([], curry, dal, AT);
    expect(withLoggedScan(fixes, curry, { ...own(1), name: 'Chicken curry' }, AT)).toEqual([]);
  });

  it('puts the newest first and stops at the most it keeps', () => {
    let fixes: ScanFix[] = [];
    for (let i = 0; i < MAX_SCAN_FIXES + 5; i++) fixes = withLoggedScan(fixes, { name: `Dish ${i}`, calories: 100 }, dal, AT);
    expect(fixes).toHaveLength(MAX_SCAN_FIXES);
    expect(fixes[0].seen).toBe(`Dish ${MAX_SCAN_FIXES + 4}`);
  });

  it('keeps nothing for a scan with no name to go by', () => {
    expect(withLoggedScan([], { name: ' the ', calories: 100 }, dal, AT)).toEqual([]);
  });

  it('forgets one dish and leaves the rest', () => {
    const fixes = withLoggedScan(withLoggedScan([], curry, dal, AT), oats, own(2), AT);
    expect(withoutFix(fixes, 'CHICKEN CURRY').map((f) => f.seen)).toEqual(['Oatmeal']);
  });

  it('joins two lists with the newest fix for each dish', () => {
    const old = withLoggedScan([], oats, own(2), '2026-11-01T00:00:00.000Z');
    const now = withLoggedScan([], oats, own(1.25), AT);
    expect(joinFixes(old, [...now, ...withLoggedScan([], curry, dal, '2026-11-02T00:00:00.000Z')]).map((f) => [f.seen, f.size])).toEqual([
      ['Oatmeal', 1.25],
      ['Chicken curry', 1],
    ]);
  });
});

describe('reading a stored fix', () => {
  it('gives back what was stored', () => {
    for (const fix of [...withLoggedScan([], curry, dal, AT), ...withLoggedScan([], oats, own(0.75), AT)]) {
      expect(cleanFix(JSON.parse(JSON.stringify(fix)))).toEqual(fix);
    }
  });

  it('drops what it cannot read', () => {
    const [good] = withLoggedScan([], curry, dal, AT);
    const bad = [null, 'x', { ...good, seen: '' }, { ...good, size: 1.1 }, { ...good, calories: -1 }, { ...good, at: 'yesterday' }, { ...good, kind: 'other' }, { ...good, name: 4 }, { ...good, proteinG: NaN }];
    expect(bad.map(cleanFix)).toEqual(bad.map(() => null));
  });
});

describe('a bigger or smaller plate', () => {
  it('steps one size at a time and stops at both ends', () => {
    expect(nextSize(1, 1)).toBe(1.25);
    expect(nextSize(1, -1)).toBe(0.75);
    expect(nextSize(0.5, -1)).toBe(0.5);
    expect(nextSize(2, 1)).toBe(2);
    // As many steps up as anyone needs, never more ways down than up.
    expect(SIZE_STEPS.filter((s) => s > 1).length).toBeGreaterThanOrEqual(SIZE_STEPS.filter((s) => s < 1).length);
    expect([0.25, 0.5, 0.75, 1, 2].every((s) => (SERVING_STEPS as readonly number[]).includes(s))).toBe(true);
  });

  it('gives a portion with a weight a new weight', () => {
    expect(sizedLabel('1 bowl, about 450 g', 1.25, 'a bit bigger')).toBe('1 bowl, about 560 g');
    expect(sizedLabel('1 vaso, unos 240 ml', 0.5, 'la mitad del tamaño')).toBe('1 vaso, unos 120 ml');
    expect(sizedLabel('6 oz', 1.5, 'much bigger')).toBe('9 oz');
    expect(sizedLabel('about 80g', 0.75, 'a bit smaller')).toBe('about 60g');
    expect(sizedLabel('1 bowl', 1, 'just right')).toBe('1 bowl');
  });

  it('says how it compares when a new weight would not tell the truth', () => {
    expect(sizedLabel('1 bowl', 1.25, 'a bit bigger')).toBe('1 bowl, a bit bigger');
    expect(sizedLabel('1 cup, about 240 g', 2, 'twice the size')).toBe('1 cup, about 240 g, twice the size');
    expect(sizedLabel('300 to 400 g', 1.5, 'much bigger')).toBe('300 to 400 g, much bigger');
    expect(sizedLabel('120 g chicken, 150 g rice', 1.5, 'much bigger')).toBe('120 g chicken, 150 g rice, much bigger');
    expect(sizedLabel('x'.repeat(90), 1.25, 'a bit bigger').length).toBeLessThanOrEqual(80);
  });

  it('sizes the numbers the way a meal is saved', () => {
    expect(sizedNumbers({ calories: 650, proteinG: 42, fiberG: 12.4 }, 1.25)).toEqual({ calories: 813, proteinG: 52.5, fiberG: 15.5 });
    expect(sizedNumbers({ calories: 99, proteinG: 3.3 }, 0.5)).toEqual({ calories: 50, proteinG: 1.7, fiberG: null });
  });
});
