import { MAP_SIZE, readPlate } from '../../src/photos/plateMap.ts';

// A made-up round white plate on a dark table, with round things put on it.

type Rgb = [number, number, number];
interface Thing {
  /** The middle and half the size, in shares of the picture. */
  x: number;
  y: number;
  r: number;
  color: Rgb;
}

const WHITE: Rgb = [226, 224, 218];
const TABLE: Rgb = [46, 44, 42];
const CHICKEN: Rgb = [190, 120, 60];
const DINNER: Thing = { x: 0.5, y: 0.5, r: 0.17, color: CHICKEN };

function photo(things: readonly Thing[], { plate = 0.46, white = WHITE, table = TABLE }: { plate?: number; white?: Rgb; table?: Rgb } = {}): Uint8Array {
  const pixels = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const [px, py] = [(x + 0.5) / MAP_SIZE, (y + 0.5) / MAP_SIZE];
      const on = [...things].reverse().find((t) => Math.hypot(px - t.x, py - t.y) < t.r);
      const under = Math.hypot(px - 0.5, py - 0.5) < plate ? white : table;
      pixels.set([...(on?.color ?? under), 255], (y * MAP_SIZE + x) * 4);
    }
  }
  return pixels;
}

const read = (things: readonly Thing[], options?: Parameters<typeof photo>[1]) => readPlate(photo(things, options), MAP_SIZE, MAP_SIZE, [1.05, 1, 0.95]);
const cell = (x: number, y: number) => (Math.floor(y * MAP_SIZE) * MAP_SIZE + Math.floor(x * MAP_SIZE)) * 4;
/** Cells inside a thing that would be wiped or covered by table. */
function touched(map: ReturnType<typeof read>, thing: Thing): number {
  let n = 0;
  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      if (Math.hypot((x + 0.5) / MAP_SIZE - thing.x, (y + 0.5) / MAP_SIZE - thing.y) >= thing.r) continue;
      const i = (y * MAP_SIZE + x) * 4;
      if (map.places[i] > 0 || (map.edge && map.places[i + 1] < 126)) n += 1;
    }
  }
  return n;
}

describe('wiping the plate', () => {
  it('wipes a loose crumb away with the plate around it', () => {
    const crumb: Thing = { x: 0.78, y: 0.4, r: 0.008, color: [120, 70, 30] };
    const map = read([DINNER, crumb]);
    expect(map.crumbs).toBe(1);
    const at = cell(crumb.x, crumb.y);
    expect(map.places[at]).toBe(255);
    for (let k = 0; k < 3; k += 1) expect(Math.abs(map.wiped[at + k] - WHITE[k])).toBeLessThan(6);
    expect(touched(map, DINNER)).toBe(0);
  });

  it('wipes a scrap of the dinner, but keeps a lone berry of the same size', () => {
    const scrap: Thing = { x: 0.78, y: 0.4, r: 0.02, color: CHICKEN };
    expect(read([DINNER, scrap]).crumbs).toBe(1);
    const berry: Thing = { ...scrap, color: [60, 70, 130] };
    expect(touched(read([DINNER, berry]), berry)).toBe(0);
  });

  it.each<[string, Thing]>([
    ['a blueberry', { x: 0.24, y: 0.4, r: 0.03, color: [50, 56, 96] }],
    ['a cube of egg white', { x: 0.24, y: 0.4, r: 0.035, color: [205, 196, 168] }],
    ['a piece the same as the rest', { x: 0.24, y: 0.4, r: 0.04, color: CHICKEN }],
  ])('never touches %s', (_what, food) => {
    const map = read([DINNER, food]);
    expect(touched(map, food)).toBe(0);
    expect(touched(map, DINNER)).toBe(0);
  });

  it('leaves seeds and chopped herbs alone: lots of bits are the dish', () => {
    const seeds = Array.from({ length: 24 }, (_, n): Thing => {
      const turn = (n / 24) * Math.PI * 2;
      return { x: 0.5 + Math.cos(turn) * 0.3, y: 0.5 + Math.sin(turn) * 0.3, r: 0.009, color: [70, 110, 40] };
    });
    expect(read([{ ...DINNER, r: 0.09 }, ...seeds]).crumbs).toBe(0);
  });
});

describe('clearing the table', () => {
  it('knows where the plate ends', () => {
    const map = read([DINNER]);
    expect(map.edge).toBe(true);
    expect(map.places[cell(0.03, 0.03) + 1]).toBeLessThan(110);
    expect(map.places[cell(0.5, 0.2) + 1]).toBeGreaterThan(200);
  });

  it.each<[string, Rgb]>([
    ['bright', [214, 60, 40]],
    ['dark', [40, 40, 52]],
  ])('never covers %s food that hangs over the edge', (_what, color) => {
    const over: Thing = { x: 0.88, y: 0.5, r: 0.12, color };
    expect(touched(read([DINNER, over]), over)).toBe(0);
  });

  it('does nothing when there is no white plate', () => {
    for (const white of [[190, 40, 30], [30, 30, 32]] as Rgb[]) {
      const map = read([DINNER], { white });
      expect(map.crumbs).toBe(0);
      expect(map.edge).toBe(false);
      expect(map.trim).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    }
  });

  it('trims a sliver of table, never into the food', () => {
    const small = read([DINNER], { plate: 0.42 });
    expect(small.trim.width).toBeLessThan(0.95);
    const wide: Thing = { x: 0.5, y: 0.5, r: 0.4, color: CHICKEN };
    const { trim } = read([wide], { plate: 0.45 });
    expect(trim.x).toBeLessThanOrEqual(0.1);
    expect(trim.x + trim.width).toBeGreaterThanOrEqual(0.9);
  });
});
