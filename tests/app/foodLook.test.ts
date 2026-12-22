import { foodLookTestPhoto as photo } from './foodLookPhoto.ts';
import { LOOK_SIZE, readLook } from '../../src/photos/foodLook.ts';

type Rgb = [number, number, number];
const read = (options: Parameters<typeof photo>[0] = {}, aspect = 4 / 3) => readLook(photo(options), LOOK_SIZE, LOOK_SIZE, aspect);
/** A color after the balance and the light, as a photo stores it. */
const lit = (rgb: Rgb, look: ReturnType<typeof read>) => rgb.map((v, k) => ((v / 255) ** 2.2 * look.gains[k] * look.light) ** (1 / 2.2));

describe('reading a meal photo', () => {
  it('gives a dim photo more light, and a bright one almost none', () => {
    expect(read({ plate: [120, 120, 120] }).light).toBeGreaterThan(2);
    const bright = read({ plate: [236, 234, 230] }).light;
    expect(bright).toBeGreaterThanOrEqual(0.9);
    expect(bright).toBeLessThan(1.1);
  });

  it.each<[string, Rgb]>([
    ['a blue kitchen', [128, 150, 182]],
    ['a yellow restaurant', [176, 130, 72]],
    ['a green shade', [140, 156, 142]],
  ])('turns the plate white in %s', (_where, plate) => {
    const [r, g, b] = lit(plate, read({ plate, food: [150, 60, 40] }));
    expect(r).toBeGreaterThan(0.75);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(0.16);
    // Clean white leans warm, never cold.
    expect(r).toBeGreaterThanOrEqual(b);
  });

  it('crops to the food, wherever it is on the table', () => {
    const { crop } = read({ at: { x: 0.68, y: 0.6, r: 0.14 } });
    expect(crop.width).toBeLessThan(0.8);
    expect(crop.x + crop.width / 2).toBeGreaterThan(0.55);
    expect(crop.x).toBeLessThan(0.54);
    expect(crop.x + crop.width).toBeGreaterThan(0.82);
  });

  it.each([
    { x: 0.5, y: 0.5, r: 0.3 },
    { x: 0.4, y: 0.55, r: 0.28 },
    { x: 0.62, y: 0.42, r: 0.25 },
  ])('never cuts into the meal: $x, $y, $r', (at) => {
    for (const aspect of [3 / 4, 1, 4 / 3]) {
      const { crop } = read({ at }, aspect);
      expect(crop.x).toBeLessThanOrEqual(at.x - at.r + 0.02);
      expect(crop.x + crop.width).toBeGreaterThanOrEqual(at.x + at.r - 0.02);
      expect(crop.y).toBeLessThanOrEqual(at.y - at.r + 0.02);
      expect(crop.y + crop.height).toBeGreaterThanOrEqual(at.y + at.r - 0.02);
    }
  });

  it.each([3 / 4, 1, 4 / 3, 16 / 9])('stays inside a photo of shape %s, and never cuts away too much', (aspect) => {
    for (const at of [{ x: 0.5, y: 0.5, r: 0.05 }, { x: 0.95, y: 0.05, r: 0.1 }, { x: 0.5, y: 0.5, r: 0.5 }]) {
      const { crop, focus } = read({ at }, aspect);
      expect(crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.x + crop.width).toBeLessThanOrEqual(1 + 1e-9);
      expect(crop.y + crop.height).toBeLessThanOrEqual(1 + 1e-9);
      expect(crop.width).toBeGreaterThan(0.5);
      expect(crop.height).toBeGreaterThan(0.5);
      const shape = (crop.width * aspect) / crop.height;
      expect(shape).toBeGreaterThan(0.74);
      // Only a meal that fills a wide photo gets a wider picture.
      expect(shape).toBeLessThan(Math.max(4 / 3, at.r === 0.5 ? aspect : 0) + 0.01);
      expect(focus.rx).toBeGreaterThan(0.3);
    }
  });

  it('is gentle with a photo it cannot read: no plate, all dark, all one color', () => {
    for (const plate of [[0, 0, 0], [200, 30, 20], [255, 255, 255]] as Rgb[]) {
      const look = read({ plate, food: plate, table: plate });
      for (const v of [...look.gains, look.light, look.crop.x, look.crop.width, look.focus.x]) expect(Number.isFinite(v)).toBe(true);
      for (const gain of look.gains) expect(gain).toBeGreaterThan(0.55);
      expect(look.light).toBeLessThanOrEqual(4);
    }
  });
});
