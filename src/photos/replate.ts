// Sets a cut-out meal on the new plate: in the middle, with even room around
// it, exactly as big as it was next to itself. Nothing is moved, turned or
// resized within the meal.

import { blur } from './cells.ts';
import type { Plating } from './cutOut.ts';

/** The food's outline (red) and its near and wide shadows (green, blue). */
export function shapes({ food, keep, pale }: Pick<Plating, 'food' | 'keep' | 'pale'>, columns: number, rows: number): Uint8Array {
  const out = new Uint8Array(columns * rows * 4);
  const mask = Float32Array.from(food);
  const edge = blur(mask, columns, rows, 1, 1);
  // Pale food on a pale plate throws a pale shadow, or it would look outlined.
  const close = blur(mask.map((v, i) => v * (pale[i] === 1 ? 0.35 : 1)), columns, rows, 1, 2);
  const wide = blur(close, columns, rows, 6, 2);
  const told = blur(Float32Array.from(keep), columns, rows, 2, 1);
  for (let i = 0; i < food.length; i += 1) {
    out[i * 4] = edge[i] * 255;
    out[i * 4 + 1] = close[i] * 255;
    out[i * 4 + 2] = wide[i] * 255;
    out[i * 4 + 3] = told[i] * 255;
  }
  return out;
}

/** The shade that was really on the plate, as the color to darken the new one with. Under the food it goes on smoothly. */
export function fallen({ food, shadow, shades }: Plating, columns: number, rows: number): Uint8Array {
  const count = columns * rows;
  const out = new Uint8Array(count * 4).fill(255);
  const has = new Float32Array(count);
  for (let i = 0; i < count; i += 1) has[i] = food[i] === 1 ? 0 : 1;
  const known = blur(has, columns, rows, 2, 1);
  // It fades away from the food, so the shade of the old rim isn't mistaken for it.
  const close = blur(Float32Array.from(food), columns, rows, 4, 2).map((v) => Math.min(1, v * 4));
  const grey = new Float32Array(count);
  for (let i = 0; i < count; i += 1) grey[i] = 0.2126 * shades[0][i] + 0.7152 * shades[1][i] + 0.0722 * shades[2][i];
  shades.forEach((one, c) => {
    const kept = new Float32Array(count);
    // A blue or a brown tint in a shadow is only the room's light, so most of it goes.
    for (let i = 0; i < count; i += 1) kept[i] = food[i] === 1 ? 0 : shadow[i] === 1 ? 1 - close[i] * (1 - Math.min(1, Math.max(0.42, (one[i] * 0.2 + grey[i] * 0.8) / 0.93))) : 1;
    const smooth = blur(kept, columns, rows, 2, 1);
    for (let i = 0; i < count; i += 1) out[i * 4 + c] = Math.sqrt(known[i] < 0.02 ? 0.4 : Math.min(1, smooth[i] / known[i])) * 255;
  });
  return out;
}

/** The smallest circle around the food, in cells; `tall` is a cell's height compared with its width. */
export function around(food: Uint8Array, columns: number, tall: number): { x: number; y: number; r: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < food.length; i += 1) {
    if (food[i] !== 1 || (food[i - 1] === 1 && food[i + 1] === 1 && food[i - columns] === 1 && food[i + columns] === 1)) continue;
    xs.push((i % columns) + 0.5);
    ys.push((Math.floor(i / columns) + 0.5) * tall);
  }
  let x = (Math.min(...xs) + Math.max(...xs)) / 2;
  let y = (Math.min(...ys) + Math.max(...ys)) / 2;
  let r = 0;
  for (let n = 1; n <= 60; n += 1) {
    let most = 0;
    let which = 0;
    for (let i = 0; i < xs.length; i += 1) {
      const d = (xs[i] - x) ** 2 + (ys[i] - y) ** 2;
      if (d > most) [most, which] = [d, i];
    }
    r = Math.sqrt(most);
    x += (xs[which] - x) / (n + 6);
    y += (ys[which] - y) / (n + 6);
  }
  return { x, y: y / tall, r };
}

/** How much of the new plate the meal takes, middle to edge: the rest is calm, empty ceramic. */
const ON_PLATE = 0.74;
/** Soup and anything else that filled its round dish goes in a bowl, a little closer to the edge. A cookie is round too, but it didn't. */
const IN_BOWL = 0.8;
const FILLS = 0.72;
const TO_THE_RIM = 0.7;
/** Flatter than this, the phone was held so low that a bowl's own side is in the photo. */
const FROM_ABOVE = 0.8;
/** A snack stays small on its plate. Smaller than this it would be lost there. */
const LEAST = 0.2;
/** How much of the finished picture the whole plate takes. */
const PLATE_SHARE = 0.93;

export interface Setting {
  /** The middle of the plate, and half its width and height, in shares of the part that was read. */
  middle: readonly [number, number];
  reach: readonly [number, number];
  /** What the finished picture shows, in half plates: its middle, and half its width. */
  view: readonly [number, number, number];
  bowl: boolean;
}

/**
 * Where the new plate goes, so the meal sits in its middle. `tall` is a cell's
 * height compared with its width. Null for a full bowl seen from the side, where
 * soup would be left floating, and for a bite too small for a whole plate.
 */
export function setMeal({ food, lean, off, plate }: Pick<Plating, 'food' | 'lean' | 'off' | 'plate'>, columns: number, rows: number, tall: number): Setting | null {
  // Seen from the side a plate is flatter; measured lying down, it's round again.
  const upright = tall / lean;
  const { x, y, r } = around(food, columns, upright);
  const filled = (food.reduce((sum, v) => sum + v, 0) * upright) / (Math.PI * r ** 2);
  const bowl = filled > FILLS && r / plate > TO_THE_RIM;
  if (bowl ? lean < FROM_ABOVE : r / plate < LEAST) return null;
  // Never bigger on the new plate than it was on its own, or a snack would look like a feast.
  const share = Math.min(bowl ? IN_BOWL : ON_PLATE, r / plate);
  const half = r / share;

  // Food that runs out of the photo: the picture ends there too, and the plate goes on past it.
  const ends = [-x, columns - x, -y * upright, (rows - y) * upright].map((v) => v / half);
  const flat = [1, 1, lean, lean];
  const view: [number, number, number] = [0, 0, Math.min(1 / PLATE_SHARE, ...ends.flatMap((end, n) => (off[n] ? [Math.max(share + 0.05, (Math.abs(end) + 1.05) / 2) * flat[n]] : [])))];
  ends.forEach((end, n) => {
    if (off[n]) view[n < 2 ? 0 : 1] = end - (Math.sign(end) * view[2]) / flat[n];
  });
  return { middle: [x / columns, y / rows], reach: [half / columns, half / upright / rows], view, bowl };
}
