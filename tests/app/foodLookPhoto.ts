// A made-up plate of food, as the tiny copy readLook reads: a table, a round
// plate and a round heap of food on it.

import { LOOK_SIZE } from '../../src/photos/foodLook.ts';

type Rgb = [number, number, number];

export function foodLookTestPhoto({
  plate = [200, 200, 200],
  food = [190, 80, 40],
  table = [70, 60, 52],
  at = { x: 0.5, y: 0.5, r: 0.2 },
}: { plate?: Rgb; food?: Rgb; table?: Rgb; at?: { x: number; y: number; r: number } } = {}): Uint8Array {
  const pixels = new Uint8Array(LOOK_SIZE * LOOK_SIZE * 4);
  for (let y = 0; y < LOOK_SIZE; y += 1) {
    for (let x = 0; x < LOOK_SIZE; x += 1) {
      const away = Math.hypot((x + 0.5) / LOOK_SIZE - at.x, (y + 0.5) / LOOK_SIZE - at.y);
      pixels.set([...(away < at.r ? food : away < at.r + 0.2 ? plate : table), 255], (y * LOOK_SIZE + x) * 4);
    }
  }
  return pixels;
}
