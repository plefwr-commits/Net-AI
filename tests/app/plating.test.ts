import { around, setMeal, shapes } from '../../src/photos/replate.ts';
import { readPlating, type Plating } from '../../src/photos/cutOut.ts';
import { MAP_SIZE, readPlate } from '../../src/photos/plateMap.ts';
import { findRound } from '../../src/photos/roundPlate.ts';

// A made-up plate on a table, with round things put on it. The promise under
// test: every bit of food comes along, at its own size, or nothing moves.

type Rgb = readonly [number, number, number];
interface Thing {
  /** The middle and half the size, in shares of the picture. */
  x: number;
  y: number;
  r: number;
  color: Rgb;
  /** Bumps in its brightness, like real food has. */
  rough?: number;
}

const WHITE: Rgb = [214, 212, 208];
const TABLE: Rgb = [46, 44, 42];
const WOOD: Rgb = [150, 100, 58];
const CHICKEN: Rgb = [176, 108, 52];
const SPINACH: Rgb = [58, 104, 40];
const EGG_WHITE: Rgb = [250, 240, 208];
const DINNER: readonly Thing[] = [
  { x: 0.42, y: 0.5, r: 0.13, color: CHICKEN, rough: 14 },
  { x: 0.62, y: 0.5, r: 0.12, color: SPINACH, rough: 12 },
];
const NOWHERE = [false, false, false, false] as const;

interface Scene {
  white?: Rgb;
  table?: Rgb;
  plate?: number;
  flat?: number;
}

function photo(things: readonly Thing[], { white = WHITE, table = TABLE, plate = 0.44, flat = 1 }: Scene = {}): Uint8Array {
  const pixels = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const [px, py] = [(x + 0.5) / MAP_SIZE, (y + 0.5) / MAP_SIZE];
      const on = [...things].reverse().find((t) => Math.hypot(px - t.x, py - t.y) < t.r);
      const under = Math.hypot(px - 0.5, (py - 0.5) / flat) < plate ? white : table;
      const bump = on?.rough ? ((((x >> 1) * 7 + (y >> 1) * 13) % 5) - 2) * (on.rough / 2) : 0;
      pixels.set([...(on?.color ?? under).map((v) => Math.max(0, Math.min(255, v + bump))), 255], (y * MAP_SIZE + x) * 4);
    }
  }
  return pixels;
}

function plating(things: readonly Thing[], scene?: Scene, goesOn: readonly boolean[] = NOWHERE): Plating {
  const pixels = photo(things, scene);
  const gains = [1, 1, 1];
  const { cells } = readPlate(pixels, MAP_SIZE, MAP_SIZE, gains);
  if (!cells) throw new Error('No plate found');
  return readPlating(pixels, gains, cells, MAP_SIZE, MAP_SIZE, goesOn, 1);
}

/** The share of a thing that comes along to the new plate. */
function kept({ food }: Plating, thing: Thing): number {
  let all = 0;
  let there = 0;
  for (let i = 0; i < food.length; i += 1) {
    if (Math.hypot(((i % MAP_SIZE) + 0.5) / MAP_SIZE - thing.x, (Math.floor(i / MAP_SIZE) + 0.5) / MAP_SIZE - thing.y) >= thing.r) continue;
    all += 1;
    there += food[i];
  }
  return there / all;
}

describe('lifting the meal off its plate', () => {
  it('takes all of the food, and none of the plate or the table', () => {
    const meal = plating(DINNER);
    expect(meal.fits).toBe(true);
    for (const thing of DINNER) expect(kept(meal, thing)).toBeGreaterThan(0.99);
    const size = DINNER.reduce((sum, t) => sum + Math.PI * (t.r * MAP_SIZE) ** 2, 0);
    expect(meal.food.reduce((sum, v) => sum + v, 0)).toBeLessThan(size * 1.05);
  });

  it.each<[string, Thing]>([
    ['egg white', { x: 0.5, y: 0.72, r: 0.09, color: EGG_WHITE, rough: 6 }],
    ['a blueberry on its own', { x: 0.24, y: 0.36, r: 0.025, color: [52, 58, 98] }],
    ['a slice of cheese', { x: 0.5, y: 0.72, r: 0.08, color: [236, 206, 132], rough: 3 }],
    ['cauliflower', { x: 0.5, y: 0.74, r: 0.1, color: [214, 208, 190], rough: 16 }],
  ])('never leaves %s behind', (_what, food) => {
    const meal = plating([...DINNER, food]);
    expect(meal.fits ? kept(meal, food) : 1).toBeGreaterThan(0.88);
    for (const thing of DINNER) expect(kept(meal, thing)).toBeGreaterThan(0.99);
  });

  it.each<[string, readonly Thing[], Scene, readonly boolean[]]>([
    ['a slice of mozzarella is a little darker than the plate', [...DINNER, { x: 0.5, y: 0.74, r: 0.1, color: [204, 203, 199] }], {}, NOWHERE],
    ['a scoop of yogurt is a little lighter', [{ x: 0.5, y: 0.68, r: 0.1, color: [224, 222, 216], rough: 1 }, ...DINNER], {}, NOWHERE],
    ['the meal runs out of the photo on two sides', [{ x: 0.5, y: 0.5, r: 0.53, color: CHICKEN, rough: 14 }, { x: 0.08, y: 0.08, r: 0.1, color: WHITE }], { plate: 0.7 }, [true, true, true, true]],
    ['there is only a crumb on it', [{ x: 0.5, y: 0.5, r: 0.05, color: CHICKEN, rough: 14 }], {}, NOWHERE],
  ])('moves nothing when %s', (_when, things, scene, goesOn) => {
    expect(plating(things, scene, goesOn).fits).toBe(false);
  });

  it('never brings a wooden table along', () => {
    const { food } = plating(DINNER, { table: WOOD });
    for (const corner of [0, MAP_SIZE - 1, (MAP_SIZE - 1) * MAP_SIZE, MAP_SIZE * MAP_SIZE - 1]) expect(food[corner]).toBe(0);
  });
});

describe('the rim of a round plate', () => {
  const lights = (flat: number) => {
    const pixels = photo([], { flat });
    return Float32Array.from({ length: MAP_SIZE * MAP_SIZE }, (_, i) => pixels[i * 4 + 1] / 255);
  };

  it.each([1, 0.8, 0.65])('tells how the phone was held (%s)', (flat) => {
    const rim = findRound(lights(flat), MAP_SIZE, MAP_SIZE, 1);
    expect(rim?.flat).toBeCloseTo(flat, 1);
    expect((rim?.r ?? 0) / MAP_SIZE).toBeCloseTo(0.44, 1);
    expect((rim?.x ?? 0) / MAP_SIZE).toBeCloseTo(0.5, 1);
  });

  it('finds none where there is none', () => {
    expect(findRound(new Float32Array(MAP_SIZE * MAP_SIZE).fill(0.6), MAP_SIZE, MAP_SIZE, 1)).toBeNull();
  });
});

describe('setting it on the new plate', () => {
  const SIZE = 100;
  const on = (inside: (x: number, y: number) => boolean) => Uint8Array.from({ length: SIZE * SIZE }, (_, i) => (inside(i % SIZE, Math.floor(i / SIZE)) ? 1 : 0));
  const box = (x: number, y: number, half: number) => on((a, b) => Math.abs(a + 0.5 - x) < half && Math.abs(b + 0.5 - y) < half);
  const set = (food: Uint8Array, rest: Partial<Parameters<typeof setMeal>[0]> = {}) => setMeal({ food, lean: 1, off: NOWHERE, plate: 45, ...rest }, SIZE, SIZE, 1);

  it('puts the meal in the middle, wherever it was', () => {
    const setting = set(box(30, 64, 14));
    expect(setting?.middle[0]).toBeCloseTo(0.3, 1);
    expect(setting?.middle[1]).toBeCloseTo(0.64, 1);
    expect(setting?.view.slice(0, 2)).toEqual([0, 0]);
  });

  it.each([10, 14, 20, 30])('never shows it bigger than it was on its own plate (%s)', (half) => {
    const food = box(50, 50, half);
    const setting = set(food);
    // Half the new plate's width, in cells, is at least the old plate's.
    expect((setting?.reach[0] ?? 0) * SIZE).toBeGreaterThanOrEqual(44.9);
  });

  it('leaves calm, empty ceramic around a big meal', () => {
    const food = box(50, 50, 44);
    expect(around(food, SIZE, 1).r / ((set(food)?.reach[0] ?? 0) * SIZE)).toBeCloseTo(0.74, 2);
  });

  it('keeps the plate a circle, or as flat as the phone saw it', () => {
    const [across, down] = set(box(50, 50, 20))?.reach ?? [0, 1];
    expect(down).toBeCloseTo(across, 5);
    const [wide, low] = set(box(50, 50, 20), { lean: 0.7 })?.reach ?? [0, 1];
    expect(low / wide).toBeCloseTo(0.7, 5);
  });

  it('gives soup a bowl, but not when the bowl was seen from the side', () => {
    const soup = on((x, y) => Math.hypot(x - 49.5, y - 49.5) < 40);
    expect(set(soup)?.bowl).toBe(true);
    expect(set(on((x, y) => Math.hypot(x - 49.5, (y - 49.5) / 0.65) < 40), { lean: 0.65 })).toBeNull();
    expect(set(box(50, 50, 20))?.bowl).toBe(false);
  });

  it('never blows a cookie up to fill a bowl', () => {
    const setting = set(on((x, y) => Math.hypot(x - 49.5, y - 49.5) < 15));
    expect(setting?.bowl).toBe(false);
    expect((setting?.reach[0] ?? 0) * SIZE).toBeCloseTo(45, 0);
  });

  it('leaves a single bite on its own plate', () => {
    expect(set(box(50, 50, 4))).toBeNull();
  });

  it('ends the picture where the food ran out of the photo', () => {
    const setting = set(box(50, 14, 14), { off: [false, false, true, false] });
    // The top of the picture is the top of the photo, seen from the plate's middle.
    const top = (-(setting?.middle[1] ?? 0) * SIZE) / ((setting?.reach[1] ?? 1) * SIZE);
    expect((setting?.view[1] ?? 0) - (setting?.view[2] ?? 0)).toBeCloseTo(top, 5);
  });

  it('throws a paler shadow under pale food', () => {
    const food = box(50, 50, 10);
    const at = (50 * SIZE + 50) * 4 + 1;
    const none = new Uint8Array(SIZE * SIZE);
    expect(shapes({ food, keep: none, pale: food }, SIZE, SIZE)[at]).toBeLessThan(shapes({ food, keep: none, pale: none }, SIZE, SIZE)[at] / 2);
  });
});
