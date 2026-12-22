// How to light a photo of a meal so it looks as good as it tasted. Reads a
// tiny copy of the photo and works out four things: what counts as white (usually
// the plate), how bright to go, where the food is, and how much of the table
// to leave out. Pure numbers, so it's the same on every phone and testable.
// foodStudio.ts does the drawing. Nothing is added that wasn't on the plate.

/** The tiny copy that gets read, in pixels each way. */
export const LOOK_SIZE = 64;

/** Part of a photo, from 0 to 1 across and down. */
export interface PhotoBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FoodLook {
  /** Red, green and blue, balanced so a white plate is white. */
  gains: [number, number, number];
  /** How much more light. */
  light: number;
  /** The part worth keeping: the food with a little room around it. */
  crop: PhotoBox;
  /** Where the food is inside that part: its middle and half its size. */
  focus: { x: number; y: number; rx: number; ry: number };
}

/** A warm white, like a clean plate by a window. */
const PLATE = [1, 0.982, 0.945].map((v) => v ** 2.2);
const PLATE_LIGHT = 0.8;
const NO_PLATE_LIGHT = 0.6;
const MOST_LIGHT = 4;
const LEAST_LIGHT = 0.9;
const ROOM = 0.13;
/** Never cut away more than this share of either side. */
const KEEP = 0.54;
const WIDEST = 4 / 3;
/** A sliver of plate past the last bit of food. */
const SPARE = 0.025;

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const between = (v: number, low: number, high: number) => {
  const t = clamp((v - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};
const lightOf = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** The value that `share` of the weight sits below. */
function atShare(weights: readonly number[], share: number): number {
  const total = weights.reduce((all, w) => all + w, 0);
  let seen = 0;
  for (let i = 0; i < weights.length; i += 1) {
    if (seen + weights[i] >= total * share) return weights[i] === 0 ? i : i + (total * share - seen) / weights[i];
    seen += weights[i];
  }
  return weights.length;
}

type Rgb = [number, number, number];

/** How far a color is from grey, from 0 to 1. */
const colorfulness = ([r, g, b]: Rgb) => {
  const most = Math.max(r, g, b);
  return most === 0 ? 0 : (most - Math.min(r, g, b)) / most;
};

/** The color of what's white in the photo, and how sure that is; null when nothing is. */
function findPlate(lin: readonly Rgb[], lights: readonly number[], sorted: readonly number[], columns: number): { color: Rgb; trust: number } | null {
  const count = lin.length;
  const average = (wanted: (i: number) => boolean, share: number): Rgb | null => {
    const sum: Rgb = [0, 0, 0];
    let n = 0;
    let weight = 0;
    for (let i = 0; i < count; i += 1) {
      if (!wanted(i)) continue;
      // The plate is in the middle. A window sill or a white table at the edge can sit in quite different light.
      const dx = ((i % columns) + 0.5) / columns - 0.5;
      const dy = (Math.floor(i / columns) + 0.5) / (count / columns) - 0.5;
      const middle = Math.exp(-(dx * dx + dy * dy) / 0.07);
      for (let k = 0; k < 3; k += 1) sum[k] += lin[i][k] * middle;
      weight += middle;
      n += 1;
    }
    return n > count * share ? (sum.map((v) => v / weight) as Rgb) : null;
  };

  // In fair light: bright, and close to no color. Food is almost never blue, so a blue one is a plate in cool light.
  const bright = sorted[Math.floor(count * 0.66)];
  const fair = average((i) => {
    const [r, g, b] = lin[i];
    return lights[i] >= bright && lights[i] <= 0.97 && colorfulness(lin[i]) < (b >= g && g >= r ? 0.62 : 0.42);
  }, 0.04);
  if (fair) return { color: fair, trust: 1 };

  // In a room with yellow bulbs even the plate is orange. It's still the
  // smooth, bright thing that's the least orange of all; a curry or a wooden
  // table has something whiter near it and never gets this far.
  const half = sorted[Math.floor(count * 0.5)];
  const orange = lin.map(([r, , b]) => r / Math.max(b, 0.002));
  const lit = orange.filter((_, i) => lights[i] >= half).sort((a, b) => a - b);
  const least = lit[Math.floor(lit.length * 0.1)] ?? 1;
  const smooth = (i: number) =>
    [i + 1, i + columns].every((n) => n >= count || Math.abs(lights[n] - lights[i]) < lights[i] * 0.14);
  const warm = average((i) => {
    const [r, g, b] = lin[i];
    return lights[i] >= half && r >= g && g >= b && orange[i] < least * 1.6 && smooth(i);
  }, 0.08);
  return warm ? { color: warm, trust: 0.93 } : null;
}

/** Less than this share of the color on the plate means it's a close-up, where the food hides the plate. */
const CLOSE_UP = 0.15;

/** For each pixel: is it between plate, left and right or above and below? (The table past a round plate's corner has plate on two sides, but never opposite ones.) */
export function betweenPlate(white: readonly boolean[], columns: number, rows: number): boolean[] {
  // Two in a line, so one bright crumb on the table isn't a plate.
  const walk = (start: number, step: number, steps: number, mark: boolean[]) => {
    let seen = 0;
    for (let n = 0, i = start; n < steps; n += 1, i += step) {
      if (seen >= 2) mark[i] = true;
      if (white[i]) seen += 1;
    }
  };
  const [left, right, above, below] = [0, 1, 2, 3].map(() => new Array<boolean>(white.length).fill(false));
  for (let y = 0; y < rows; y += 1) {
    walk(y * columns, 1, columns, left);
    walk(y * columns + columns - 1, -1, columns, right);
  }
  for (let x = 0; x < columns; x += 1) {
    walk(x, columns, rows, above);
    walk((rows - 1) * columns + x, -columns, rows, below);
  }
  return white.map((_, i) => (left[i] && right[i]) || (above[i] && below[i]));
}

/** Starts at colorful spots with plate on both sides and follows the color outward. The plate's rim stops it before the table. */
export function spreadFrom(plain: readonly number[], onPlate: readonly boolean[], columns: number): number[] {
  const out = new Array<number>(plain.length).fill(0);
  const next: number[] = [];
  const reach = (i: number, least: number) => {
    if (i < 0 || i >= plain.length || out[i] > 0 || plain[i] <= least) return;
    out[i] = plain[i];
    next.push(i);
  };
  for (let i = 0; i < plain.length; i += 1) if (onPlate[i]) reach(i, 0.2);
  while (next.length > 0) {
    const i = next.pop() as number;
    const x = i % columns;
    if (x > 0) reach(i - 1, 0.05);
    if (x < columns - 1) reach(i + 1, 0.05);
    reach(i - columns, 0.05);
    reach(i + columns, 0.05);
  }
  return out;
}

/** The rows and columns that hold food: from the meal outward, as far as its color goes. */
function foodBox(balanced: readonly Rgb[], lit: readonly number[], meal: readonly boolean[], columns: number): { left: number; right: number; top: number; bottom: number } | null {
  const rows = balanced.length / columns;
  const strong = balanced.map((rgb, i) => (colorfulness(rgb) > 0.36 && lit[i] > 0.02 ? 1 : 0));
  const box = { left: columns, right: 0, top: rows, bottom: 0 };
  const done = new Array<boolean>(balanced.length).fill(false);
  for (let i = 0; i < balanced.length; i += 1) {
    if (!meal[i] || strong[i] === 0 || done[i]) continue;
    let [size, border] = [0, 0];
    const own = { left: columns, right: 0, top: rows, bottom: 0 };
    spreadFrom(strong, strong.map((_, k) => k === i), columns).forEach((v, k) => {
      if (v === 0) return;
      done[k] = true;
      size += 1;
      const x = k % columns;
      const y = (k - x) / columns;
      if (x === 0 || y === 0 || x === columns - 1 || y === rows - 1) border += 1;
      own.left = Math.min(own.left, x);
      own.right = Math.max(own.right, x + 1);
      own.top = Math.min(own.top, y);
      own.bottom = Math.max(own.bottom, y + 1);
    });
    // One or two cells are a crumb. A lot of color along the photo's border is a wooden table.
    if (size < 3 || border > columns * 0.08) continue;
    box.left = Math.min(box.left, own.left);
    box.right = Math.max(box.right, own.right);
    box.top = Math.min(box.top, own.top);
    box.bottom = Math.max(box.bottom, own.bottom);
  }
  return box.right === 0 ? null : box;
}

/** `pixels` is red, green, blue, alpha from the top left; `aspect` is the full photo's width over its height. */
export function readLook(pixels: ArrayLike<number>, columns: number, rows: number, aspect: number): FoodLook {
  const count = columns * rows;
  const lin: Rgb[] = [];
  const lights: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const rgb = [0, 1, 2].map((k) => (pixels[i * 4 + k] / 255) ** 2.2) as Rgb;
    lin.push(rgb);
    lights.push(lightOf(...rgb));
  }
  const sorted = [...lights].sort((a, b) => a - b);

  const found = findPlate(lin, lights, sorted, columns);
  // Too dark to call anything white.
  const plate = found && lightOf(...found.color) > 0.004 ? found : null;
  const white = plate?.color ?? [1, 1, 1];
  const raw = PLATE.map((v, k) => (v / Math.max(white[k], 0.02)) ** (plate?.trust ?? 1));
  const kept = lightOf(white[0], white[1], white[2]) / lightOf(raw[0] * white[0], raw[1] * white[1], raw[2] * white[2]);
  const gains = (plate ? raw.map((v) => clamp(v * kept, 0.6, 3.2)) : [1.02, 1, 0.96]) as Rgb;
  const light = plate
    ? clamp(PLATE_LIGHT / Math.max(lightOf(white[0], white[1], white[2]), 0.02), LEAST_LIGHT, MOST_LIGHT)
    : clamp(NO_PLATE_LIGHT / Math.max(sorted[Math.floor(count * 0.92)], 0.02), LEAST_LIGHT, MOST_LIGHT);

  // The food: color, near the middle, that isn't too dark to be the table's
  // edge. A wooden table is as brown as a steak, so with a plate in the photo,
  // food is what has plate around it, and everything touching that.
  const balanced = lin.map((rgb) => rgb.map((v, k) => v * gains[k]) as Rgb);
  const clean = balanced.map((rgb, i) => plate !== null && colorfulness(rgb) < 0.24 && lights[i] * light > 0.3);
  const inPlate = plate !== null && clean.filter(Boolean).length > count * 0.06 ? betweenPlate(clean, columns, rows) : null;
  const plain = new Array<number>(count);
  for (let i = 0; i < count; i += 1) {
    const dx = ((i % columns) + 0.5) / columns - 0.5;
    const dy = (Math.floor(i / columns) + 0.5) / rows - 0.5;
    plain[i] = between(colorfulness(balanced[i]), 0.3, 0.62) * between(lights[i] * light, 0.012, 0.05) * Math.exp(-(dx * dx + dy * dy) / 0.09);
  }
  const sum = (list: readonly number[]) => list.reduce((all, v) => all + v, 0);
  const onPlate = inPlate ? spreadFrom(plain, inPlate, columns) : plain;
  const weights = sum(onPlate) > sum(plain) * CLOSE_UP ? onPlate : plain;
  const food = sum(weights);
  const across = new Array<number>(columns).fill(0);
  const down = new Array<number>(rows).fill(0);
  weights.forEach((w, i) => {
    across[i % columns] += w;
    down[Math.floor(i / columns)] += w;
  });
  const box = food > count * 0.012
    ? {
        left: atShare(across, 0.04) / columns,
        right: atShare(across, 0.96) / columns,
        top: atShare(down, 0.04) / rows,
        bottom: atShare(down, 0.96) / rows,
      }
    : { left: 0.15, right: 0.85, top: 0.15, bottom: 0.85 };

  // Everything on the plate, right to its last leaf: the crop may never cut
  // into food that was whole in the photo.
  const whole = weights === onPlate && inPlate ? foodBox(balanced, lights.map((v) => v * light), inPlate.map((on, i) => on && onPlate[i] > 0.06), columns) : null;
  const all = {
    left: Math.max(0, Math.min(box.left, whole ? whole.left / columns - SPARE : 1)) * aspect,
    right: Math.min(1, Math.max(box.right, whole ? whole.right / columns + SPARE : 0)) * aspect,
    top: Math.max(0, Math.min(box.top, whole ? whole.top / rows - SPARE : 1)),
    bottom: Math.min(1, Math.max(box.bottom, whole ? whole.bottom / rows + SPARE : 0)),
  };

  // Real sizes from here: a photo `aspect` wide and 1 tall.
  const middleX = ((box.left + box.right) / 2) * aspect;
  const middleY = (box.top + box.bottom) / 2;
  let width = Math.max((box.right - box.left) * aspect + ROOM * 2, KEEP * aspect);
  let height = Math.max(box.bottom - box.top + ROOM * 2, KEEP);
  width = Math.min(Math.max(width, all.right - all.left), aspect);
  height = Math.min(Math.max(height, all.bottom - all.top), 1);
  // Between a square and a little wide, so it sits well in every card.
  if (width < height) width = Math.min(height, aspect);
  if (width > height * WIDEST) height = Math.min(width / WIDEST, 1);
  if (width > height * WIDEST) width = Math.max(height * WIDEST, whole ? all.right - all.left : 0);
  // A narrow photo of something tall stays tall.
  if (width < height) height = whole ? Math.max(width, all.bottom - all.top) : width;
  const place = (middle: number, size: number, from: number, to: number, end: number) => clamp(Math.min(Math.max(middle - size / 2, to - size), Math.max(from, to - size)), 0, end - size);
  const left = place(middleX, width, all.left, all.right, aspect);
  const top = place(middleY, height, all.top, all.bottom, 1);
  const crop = { x: left / aspect, y: top, width: width / aspect, height };
  return {
    gains,
    light,
    crop,
    focus: {
      x: (middleX - left) / width,
      y: (middleY - top) / height,
      rx: clamp(((box.right - box.left) * aspect) / 2 / width + 0.1, 0.32, 0.6),
      ry: clamp((box.bottom - box.top) / 2 / height + 0.1, 0.32, 0.6),
    },
  };
}
