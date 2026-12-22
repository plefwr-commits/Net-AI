// Finds what a careful cook would wipe away before a photo: loose crumbs, drips
// and stains on the plate, and the clutter on the table around it. It only ever
// points at places. The food itself (anything bigger than a crumb, or touching
// the food) is never marked, so the meal stays exactly the meal it was.
// Pure numbers, like foodLook.ts; foodStudio.ts does the wiping.

import { betweenPlate, type PhotoBox, spreadFrom } from './foodLook.ts';

/** The copy that gets read, in pixels each way. */
export const MAP_SIZE = 192;

/** How many cells past the plate's edge the map still measures. */
export const EDGE_REACH = 16;

export interface PlateMap {
  /** For each cell: the photo with the mess wiped away (red, green, blue), then 255. */
  wiped: Uint8Array;
  /** For each cell: how much to wipe (red), and how far inside the plate it is (green: 128 is the edge), and whether it's bare plate (blue). */
  places: Uint8Array;
  /** The part to show, in shares of the picture: slivers of table at the sides are trimmed, never food. */
  trim: PhotoBox;
  /** How many crumbs, drips and stains there are. */
  crumbs: number;
  /** False when there's no clear plate, so the table is left alone. */
  edge: boolean;
}

/** A crumb is smaller than this share of the picture: a grain of rice, never a pea. */
const CRUMB = 0.0009;
/** A bit up to this size is a crumb too when it's the color of something far bigger on the plate: a scrap of the egg, not a lone blueberry. */
const SCRAP = 0.0015;
/** A stain is flat, with no edge of its own, so it can be bigger and still not be food. */
const STAIN = 0.002;
/** Lots of small things (seeds, sprinkles, chopped herbs) are the dish, not a mess. */
const DISH_OF_BITS = 0.05;
/** At most this share comes off each side, and only while more than this share of that side is table. */
const TRIM = 0.12;
const TABLE_SIDE = 0.1;
/** Marks a place that goes pale and out of focus, instead of being covered: a wooden table, or clutter at the side. */
const HAZY = -1.3;
/** A table bigger than this share of the picture is part of the scene, and stays. */
const SCENE = 0.25;
/** How far in from a side of the photo a dark band may reach, as a share of it. */
const BAND = 0.13;
/** Less than this share of the picture is a small bit of table. */
const SMALL = 0.03;
/** The table is judged in this many slices around the plate, like a pie. */
const SLICES = 32;
/** Food at the plate's edge may hang over it by this many cells. */
const OVERHANG = 14;
/** How far clean plate is followed into the gaps between foods, in cells. */
const GAP = 12;
/** Room to leave around the food, in shares of the picture. */
const TRIM_ROOM = 0.05;
/** How far inside the plate a crumb has to be, so the shine on the rim isn't one. */
const PAST_RIM = 5;

/** Every cell within `reach` of a marked one, measured in two sweeps. */
function near(marked: Uint8Array, columns: number, rows: number, reach: number): Uint8Array {
  const count = columns * rows;
  // Straight steps cost 3 and slanted ones 4, close to a true circle.
  const far = new Uint16Array(count);
  for (let i = 0; i < count; i += 1) {
    if (marked[i] === 1) continue;
    const x = i % columns;
    let least = 999;
    if (x > 0) least = far[i - 1] + 3;
    if (i >= columns) {
      least = Math.min(least, far[i - columns] + 3);
      if (x > 0) least = Math.min(least, far[i - columns - 1] + 4);
      if (x < columns - 1) least = Math.min(least, far[i - columns + 1] + 4);
    }
    far[i] = least;
  }
  const out = new Uint8Array(count);
  for (let i = count - 1; i >= 0; i -= 1) {
    if (far[i] > 0) {
      const x = i % columns;
      let least = far[i];
      if (x < columns - 1) least = Math.min(least, far[i + 1] + 3);
      if (i < count - columns) {
        least = Math.min(least, far[i + columns] + 3);
        if (x < columns - 1) least = Math.min(least, far[i + columns + 1] + 4);
        if (x > 0) least = Math.min(least, far[i + columns - 1] + 4);
      }
      far[i] = least;
    }
    if (far[i] <= reach * 3) out[i] = 1;
  }
  return out;
}

const opposite = (mask: Uint8Array) => mask.map((v) => 1 - v);

/** Every connected patch of marked cells. */
function patches(marked: Uint8Array, columns: number, rows: number): number[][] {
  const wanted = marked.slice();
  const all: number[][] = [];
  for (let start = 0; start < wanted.length; start += 1) {
    if (wanted[start] !== 1) continue;
    wanted[start] = 0;
    const cells = [start];
    for (let n = 0; n < cells.length; n += 1) {
      const i = cells[n];
      const x = i % columns;
      const y = (i - x) / columns;
      for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, y + 1); j += 1) {
        for (let k = Math.max(0, x - 1); k <= Math.min(columns - 1, x + 1); k += 1) {
          const next = j * columns + k;
          if (wanted[next] !== 1) continue;
          wanted[next] = 0;
          cells.push(next);
        }
      }
    }
    all.push(cells);
  }
  return all;
}

type Corner = readonly [number, number];

/** The tightest band around everything marked: the plate's outline, even where food covers it. */
function outline(marked: Uint8Array, columns: number, rows: number): Corner[] {
  // The first and last in each row are enough.
  const left: Corner[] = [];
  const right: Corner[] = [];
  for (let y = 0; y < rows; y += 1) {
    const row = y * columns;
    let first = 0;
    while (first < columns && marked[row + first] !== 1) first += 1;
    if (first === columns) continue;
    let last = columns - 1;
    while (marked[row + last] !== 1) last -= 1;
    left.push([first, y]);
    right.push([last, y]);
  }
  const side = (points: readonly Corner[]) => {
    const out: Corner[] = [];
    for (const p of points) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out;
  };
  return [...side(right), ...side(left.reverse())];
}

/** How far inside the outline each cell is, in cells; below zero is outside. */
function depthIn(corners: readonly Corner[], columns: number, rows: number): Float32Array {
  const depth = new Float32Array(columns * rows).fill(columns);
  corners.forEach((a, n) => {
    const b = corners[(n + 1) % corners.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length === 0) return;
    const nx = -(b[1] - a[1]) / length;
    const ny = (b[0] - a[0]) / length;
    // An outline cut off by the photo's own edge isn't the plate's edge.
    const cut = [0, 1].some((k) => a[k] === b[k] && (a[k] <= 1 || a[k] >= (k === 0 ? columns : rows) - 2));
    if (cut) return;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        const d = (x - a[0]) * nx + (y - a[1]) * ny;
        const i = y * columns + x;
        if (d < depth[i]) depth[i] = d;
      }
    }
  });
  return depth;
}

/** Softens the blue part of the map, so where the plate meets the food there's never a visible step. */
function soften(places: Uint8Array, columns: number, rows: number, reach: number): void {
  const line = new Float32Array(Math.max(columns, rows));
  const pass = (start: number, step: number, length: number) => {
    let sum = 0;
    for (let n = -reach; n <= reach; n += 1) sum += places[(start + Math.max(0, Math.min(length - 1, n)) * step) * 4 + 2];
    for (let n = 0; n < length; n += 1) {
      line[n] = sum / (reach * 2 + 1);
      sum += places[(start + Math.min(length - 1, n + reach + 1) * step) * 4 + 2] - places[(start + Math.max(0, n - reach) * step) * 4 + 2];
    }
    for (let n = 0; n < length; n += 1) places[(start + n * step) * 4 + 2] = Math.round(line[n]);
  };
  for (let round = 0; round < 2; round += 1) {
    for (let y = 0; y < rows; y += 1) pass(y * columns, 1, columns);
    for (let x = 0; x < columns; x += 1) pass(x, columns, rows);
  }
}

/** Takes slivers of table off the sides, one line at a time, and stops well before the food. */
function trimTo(inside: Float32Array, isFood: Uint8Array, open: Uint8Array, columns: number, rows: number): PhotoBox {
  const roomX = Math.round(columns * TRIM_ROOM);
  const roomY = Math.round(rows * TRIM_ROOM);
  let [left, right, top, bottom] = [columns, -1, rows, -1];
  for (let i = 0; i < isFood.length; i += 1) {
    if (isFood[i] !== 1) continue;
    const x = i % columns;
    const y = (i - x) / columns;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const most = [Math.min(columns * TRIM, left - roomX), Math.min(columns * TRIM, columns - 1 - right - roomX), Math.min(rows * TRIM, top - roomY), Math.min(rows * TRIM, rows - 1 - bottom - roomY)];
  const off = [0, 0, 0, 0];
  const table = (side: number) => {
    const across = side > 1;
    const at = side === 0 ? off[0] : side === 1 ? columns - 1 - off[1] : side === 2 ? off[2] : rows - 1 - off[3];
    const [from, to] = across ? [off[0], columns - off[1]] : [off[2], rows - off[3]];
    let out = 0;
    for (let n = from; n < to; n += 1) {
      const i = across ? at * columns + n : n * columns + at;
      if (inside[i] < -0.5) out += 1;
      else if (open[i] !== 1 && isFood[i] !== 1) out += 2;
    }
    return out / (to - from);
  };
  for (;;) {
    let worst = -1;
    let share = TABLE_SIDE;
    for (let side = 0; side < 4; side += 1) {
      if (off[side] + 1 > most[side]) continue;
      const now = table(side);
      if (now > share) [worst, share] = [side, now];
    }
    if (worst < 0) break;
    off[worst] += 1;
  }
  return { x: off[0] / columns, y: off[2] / rows, width: (columns - off[0] - off[1]) / columns, height: (rows - off[2] - off[3]) / rows };
}

/**
 * A thin dark band with no color, hugging a side of the photo and never
 * reaching inward, is the edge of a table or a tray, even when the table is as
 * white as the plate. A pile of dark berries or olives always reaches further in.
 * It's trimmed off where no food is in the way, and never painted over.
 */
function darkEdges(lights: Float32Array, colors: Float32Array, columns: number, rows: number): Uint8Array {
  const byColor = near(Uint8Array.from(colors, (v, i) => (v > 0.35 && lights[i] > 0.03 ? 1 : 0)), columns, rows, 3);
  const dark = Uint8Array.from(lights, (v, i) => (v < 0.16 && (colors[i] < 0.35 || v < 0.03) && byColor[i] !== 1 ? 1 : 0));
  const found = new Uint8Array(lights.length);
  for (const cells of patches(dark, columns, rows)) {
    const along = [0, 0, 0, 0];
    let deepest = 0;
    for (const i of cells) {
      const x = i % columns;
      const y = (i - x) / columns;
      const away = [x / columns, (columns - 1 - x) / columns, y / rows, (rows - 1 - y) / rows];
      deepest = Math.max(deepest, Math.min(...away));
      away.forEach((v, n) => {
        if (v < 0.03) along[n] += 1 / (n < 2 ? rows : columns) / Math.ceil(0.03 * (n < 2 ? columns : rows));
      });
    }
    if (deepest < BAND && Math.max(...along) > 0.3) for (const i of cells) found[i] = 1;
  }
  return found;
}

const FULL = 1;
const WHOLE: PhotoBox = { x: 0, y: 0, width: FULL, height: FULL };

/**
 * `pixels` is red, green, blue, alpha from the top left, of the part of the
 * photo that's kept; `gains` is red, green and blue balanced and brightened
 * (foodLook's gains times its light), so a plate reads about 0.8.
 */
export function readPlate(pixels: Uint8Array, columns: number, rows: number, gains: readonly number[]): PlateMap {
  const count = columns * rows;
  const lights = new Float32Array(count);
  const colors = new Float32Array(count);
  const toLight = new Float32Array(256);
  for (let v = 0; v < 256; v += 1) toLight[v] = (v / 255) ** 2.2;
  for (let i = 0; i < count; i += 1) {
    const r = toLight[pixels[i * 4]] * gains[0];
    const g = toLight[pixels[i * 4 + 1]] * gains[1];
    const b = toLight[pixels[i * 4 + 2]] * gains[2];
    const most = Math.max(r, g, b);
    lights[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    colors[i] = most === 0 ? 0 : (most - Math.min(r, g, b)) / most;
  }

  const wiped = pixels.slice(0, count * 4);
  const places = new Uint8Array(count * 4).fill(255);
  for (let i = 0; i < count; i += 1) {
    places[i * 4] = 0;
    places[i * 4 + 2] = 0;
  }

  // Clean plate is white, bright and smooth. Start where that's certain and
  // follow it through its own soft shadows; anything with an edge stops it.
  const plate = new Uint8Array(count);
  const next: number[] = [];
  const step = (i: number, j: number) => Math.abs(lights[i] - lights[j]) / Math.max(lights[i], lights[j], 0.02);
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < columns - 1; x += 1) {
      const i = y * columns + x;
      if (lights[i] < 0.42 || colors[i] > 0.2) continue;
      if (step(i, i + 1) > 0.06 || step(i, i - 1) > 0.06 || step(i, i + columns) > 0.06 || step(i, i - columns) > 0.06) continue;
      plate[i] = 1;
      next.push(i);
    }
  }
  const follow = (i: number, j: number) => {
    if (j < 0 || j >= count || plate[j] === 1 || lights[j] < 0.2 || colors[j] > 0.27 || step(i, j) > 0.09) return;
    plate[j] = 1;
    next.push(j);
  };
  while (next.length > 0) {
    const i = next.pop() as number;
    const x = i % columns;
    if (x > 0) follow(i, i - 1);
    if (x < columns - 1) follow(i, i + 1);
    follow(i, i - columns);
    follow(i, i + columns);
  }

  // Only wide, open plate counts. Smooth spots inside a heap of rice don't.
  const core = opposite(near(opposite(plate), columns, rows, 2));
  const wide = new Uint8Array(count);
  let size = 0;
  for (const cells of patches(core, columns, rows)) {
    if (cells.length < count * 0.003) continue;
    size += cells.length;
    for (const i of cells) wide[i] = 1;
  }
  if (size < count * 0.05) return { wiped, places, trim: WHOLE, crumbs: 0, edge: false };
  // From there it reaches a little way into the narrow gaps between foods.
  const open = wide.slice();
  let front: number[] = [];
  for (let i = 0; i < count; i += 1) if (wide[i] === 1) front.push(i);
  for (let n = 0; n < GAP; n += 1) {
    const reached: number[] = [];
    const reach = (j: number) => {
      if (j < 0 || j >= count || open[j] === 1 || plate[j] !== 1) return;
      open[j] = 1;
      reached.push(j);
    };
    for (const i of front) {
      const x = i % columns;
      if (x > 0) reach(i - 1);
      if (x < columns - 1) reach(i + 1);
      reach(i - columns);
      reach(i + columns);
    }
    front = reached;
  }

  // The outline goes around the plate and the food on it. A table as white as
  // the plate or as brown as the food only makes it wider, and then less is cleared.
  const strong = new Array<number>(count);
  const isPlate = new Array<boolean>(count);
  for (let i = 0; i < count; i += 1) {
    strong[i] = open[i] !== 1 && colors[i] > 0.34 && lights[i] > 0.02 ? 1 : 0;
    isPlate[i] = open[i] === 1;
  }
  const meal = spreadFrom(strong, betweenPlate(isPlate, columns, rows), columns);
  const all = open.map((v, i) => (v === 1 || meal[i] > 0 ? 1 : 0));
  const inside = depthIn(outline(all, columns, rows), columns, rows);
  const others = patches(opposite(open), columns, rows);
  const large = others.filter((cells) => cells.length > count * STAIN);
  // Well inside the plate it can only be food. Near the rim it's food when it has color, or when it goes on from there.
  const deep = new Uint8Array(count);
  for (const cells of large) for (const i of cells) if (inside[i] > PAST_RIM * 2) deep[i] = 1;
  const byFood = near(deep, columns, rows, PAST_RIM * 2);
  const isFood = new Uint8Array(count);
  for (const cells of large) for (const i of cells) if (inside[i] > 1 && (meal[i] > 0 || byFood[i] === 1)) isFood[i] = 1;
  const rim = darkEdges(lights, colors, columns, rows);
  for (let i = 0; i < count; i += 1) if (rim[i] === 1) isFood[i] = 0;
  const trim = trimTo(inside, isFood, open, columns, rows);

  // Past the edge there may be food the outline missed (dark berries), or a
  // nice wooden table. When in doubt it stays exactly as it is.
  const past = new Uint8Array(count);
  const strongPast = new Uint8Array(count);
  let table = 0;
  for (let i = 0; i < count; i += 1) {
    if (inside[i] >= 0) continue;
    past[i] = 1;
    table += 1;
    if (colors[i] > 0.34 && lights[i] > 0.03) strongPast[i] = 1;
  }
  // Just inside a table's edge there's plate. Where there's food instead, the food goes on past the edge.
  const goesOn = (cells: readonly number[]) => {
    let more = 0;
    let rim = 0;
    for (const i of cells) {
      if (inside[i] < -1.5) continue;
      const x = i % columns;
      const y = (i - x) / columns;
      for (const [dx, dy] of [[5, 0], [-5, 0], [0, 5], [0, -5]] as const) {
        const [k, j] = [x + dx, y + dy];
        if (k < 0 || k >= columns || j < 0 || j >= rows || inside[j * columns + k] < 2) continue;
        if (open[j * columns + k] === 1) rim += 1;
        else more += 1;
      }
    }
    return more > (more + rim) * 0.3;
  };
  // Judged slice by slice around the plate: food only hangs over where it reaches the edge.
  let [middleX, middleY, onIt] = [0, 0, 0];
  for (let i = 0; i < count; i += 1) {
    if (inside[i] < 0) continue;
    middleX += i % columns;
    middleY += Math.floor(i / columns);
    onIt += 1;
  }
  const slices: number[][] = Array.from({ length: SLICES }, () => []);
  for (let i = 0; i < count; i += 1) {
    if (past[i] !== 1) continue;
    const turn = Math.atan2(Math.floor(i / columns) - middleY / onIt, (i % columns) - middleX / onIt) / (Math.PI * 2) + 0.5;
    slices[Math.min(SLICES - 1, Math.floor(turn * SLICES))].push(i);
  }
  const kept = new Uint8Array(count);
  const over = slices.map(goesOn);
  slices.forEach((cells, n) => {
    if (over[n] || over[(n + 1) % SLICES] || over[(n + SLICES - 1) % SLICES]) for (const i of cells) kept[i] = 1;
  });
  const hazy = new Uint8Array(count);
  let wood = 0;
  for (const cells of patches(strongPast, columns, rows)) {
    // Strong color is food. A big patch of quiet color is most likely a wooden table.
    const strongest = cells.reduce((sum, i) => sum + colors[i], 0) > cells.length * 0.72;
    if (!strongest && cells.length <= count * 0.012) continue;
    if (!strongest) wood += cells.length;
    for (const i of cells) (strongest ? kept : hazy)[i] = 1;
  }

  // And right next to food that reaches the edge, nothing is covered.
  const byEdge = near(isFood.map((v, i) => (v === 1 && inside[i] < 2.5 ? 1 : 0)), columns, rows, OVERHANG);
  for (let i = 0; i < count; i += 1) if (past[i] === 1 && byEdge[i] === 1) kept[i] = 1;
  // Rounded off, so it doesn't look torn. And a small clean bit next to a natural table looks odd: all or nothing there.
  const rounded = near(kept, columns, rows, 4);
  for (let i = 0; i < count; i += 1) if (past[i] === 1 && rounded[i] === 1) kept[i] = 1;
  const clean = past.map((v, i) => (v === 1 && kept[i] !== 1 ? 1 : 0));
  for (const cells of patches(clean, columns, rows)) {
    const touching = cells.some((i) => [i - 1, i + 1, i - columns, i + columns].some((k) => kept[k] === 1));
    if (touching && cells.length < count * SMALL) for (const i of cells) kept[i] = 1;
  }

  // Clutter at the side that a table as white as the plate let in: a cable, a phone's corner. Never close to food.
  const byMeal = near(isFood, columns, rows, 6);
  for (const cells of others) {
    if (cells.length > count * 0.02 || cells.length < 24) continue;
    if (cells.reduce((sum, i) => sum + lights[i], 0) > cells.length * 0.4) continue;
    const atSide = cells.some((i) => i % columns === 0 || i % columns === columns - 1 || i < columns || i >= count - columns);
    if (atSide && !cells.some((i) => byMeal[i] === 1 || colors[i] > 0.6)) for (const i of cells) hazy[i] = 1;
  }

  const scene = wood > table * 0.4 && table > count * SCENE;
  const soft = near(hazy, columns, rows, 1);
  for (let i = 0; i < count; i += 1) {
    if (scene || kept[i] === 1) inside[i] = EDGE_REACH;
    else if (soft[i] === 1) inside[i] = HAZY;
  }
  for (let i = 0; i < count; i += 1) places[i * 4 + 1] = Math.round(128 + (Math.max(-EDGE_REACH, Math.min(EDGE_REACH, inside[i])) / EDGE_REACH) * 127);

  // Everything on the plate that isn't plate, patch by patch.
  // The tint of a cell, whatever the light: its share of red and of green.
  const tint = (i: number): readonly [number, number] => {
    const [r, g, b] = [0, 1, 2].map((k) => toLight[pixels[i * 4 + k]] * gains[k]);
    return [r / (r + g + b + 0.001), g / (r + g + b + 0.001)];
  };
  const big = large.flat().filter((i) => colors[i] > 0.3);
  /** Is there far more of this same food elsewhere on the plate? */
  const isScrap = (cells: readonly number[]) => {
    const own = [...cells].sort((a, b) => colors[b] - colors[a]).slice(0, Math.ceil(cells.length / 3)).map(tint);
    const [red, green] = [0, 1].map((k) => own.reduce((sum, t) => sum + t[k], 0) / own.length);
    let same = 0;
    for (let n = 0; n < big.length; n += 3) {
      const [r, g] = tint(big[n]);
      if (Math.abs(r - red) < 0.045 && Math.abs(g - green) < 0.045) same += 3;
    }
    return same > cells.length * 12;
  };
  const mess: number[][] = [];
  let bits = 0;
  let food = isFood.reduce((sum, v) => sum + v, 0);
  for (const cells of others) {
    if (cells.length > count * STAIN) continue;
    if (cells.some((i) => inside[i] < PAST_RIM)) continue;
    let [left, right, top, bottom] = [columns, 0, rows, 0];
    for (const i of cells) {
      const x = i % columns;
      const y = (i - x) / columns;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (left < 3 || top < 3 || right > columns - 4 || bottom > rows - 4) continue;
    // Clean plate all around it, or it's a piece of something bigger.
    let ring = 0;
    let clear = 0;
    let around = 0;
    for (let y = top - 2; y <= bottom + 2; y += 1) {
      for (let x = left - 2; x <= right + 2; x += 1) {
        if (x >= left && x <= right && y >= top && y <= bottom) continue;
        ring += 1;
        if (open[y * columns + x] !== 1) continue;
        clear += 1;
        around += lights[y * columns + x];
      }
    }
    if (clear < ring * 0.45) continue;
    around /= clear;
    let darkest = around;
    let sharpest = 0;
    for (const i of cells) {
      darkest = Math.min(darkest, lights[i]);
      sharpest = Math.max(sharpest, step(i, i + 1), step(i, i + columns));
    }
    const flat = darkest > around * 0.66 && sharpest < 0.16;
    if (!flat && cells.length > count * CRUMB && (cells.length > count * SCRAP || !isScrap(cells))) {
      food += cells.length;
      continue;
    }
    if (!flat) bits += cells.length;
    mess.push(cells);
  }
  for (let i = 0; i < count; i += 1) if (open[i] === 1) places[i * 4 + 2] = 255;
  // With hardly any white in the photo, the plate isn't white, and the white may be rice.
  const wipe = size < count * 0.1 || bits > food * DISH_OF_BITS ? [] : mess;

  // Each one is covered with the plate's own color from right around it.
  const marked = new Uint8Array(count);
  for (const cells of wipe) for (const i of cells) marked[i] = 1;
  const cover = near(marked, columns, rows, 2);
  for (const cells of wipe) {
    let [left, right, top, bottom] = [columns, 0, rows, 0];
    for (const i of cells) {
      const x = i % columns;
      const y = (i - x) / columns;
      left = Math.min(left, x - 2);
      right = Math.max(right, x + 2);
      top = Math.min(top, y - 2);
      bottom = Math.max(bottom, y + 2);
    }
    const ring: number[] = [];
    for (let y = Math.max(0, top - 2); y <= Math.min(rows - 1, bottom + 2); y += 1) {
      for (let x = Math.max(0, left - 2); x <= Math.min(columns - 1, right + 2); x += 1) {
        const i = y * columns + x;
        if (open[i] === 1 && cover[i] !== 1) ring.push(i);
      }
    }
    if (ring.length === 0) continue;
    for (let y = Math.max(0, top); y <= Math.min(rows - 1, bottom); y += 1) {
      for (let x = Math.max(0, left); x <= Math.min(columns - 1, right); x += 1) {
        const i = y * columns + x;
        if (cover[i] !== 1 || (open[i] !== 1 && marked[i] !== 1)) continue;
        let [r, g, b, weight] = [0, 0, 0, 0];
        for (const j of ring) {
          const dx = (j % columns) - x;
          const dy = Math.floor(j / columns) - y;
          const w = 1 / (dx * dx + dy * dy);
          r += pixels[j * 4] * w;
          g += pixels[j * 4 + 1] * w;
          b += pixels[j * 4 + 2] * w;
          weight += w;
        }
        wiped[i * 4] = Math.round(r / weight);
        wiped[i * 4 + 1] = Math.round(g / weight);
        wiped[i * 4 + 2] = Math.round(b / weight);
        places[i * 4] = 255;
        places[i * 4 + 2] = 255;
      }
    }
  }
  soften(places, columns, rows, 2);
  return { wiped, places, trim, crumbs: wipe.length, edge: true };
}
