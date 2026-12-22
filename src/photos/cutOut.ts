// Finds the food in a photo, cell by cell, so it can be set on a finer plate:
// what's food, what's the shadow it throws, and what's the old plate or the
// table. It only ever says yes when it's sure. A wooden board, a white egg on
// a white plate or a meal that runs out of the photo: then nothing is moved,
// and the person keeps their own plate.

import { blur, near, patches } from './cells.ts';
import type { PlateCells } from './plateMap.ts';
import { findRound, type RoundPlate } from './roundPlate.ts';

/** How far in from the plate's outline there can still be table, in cells. */
const UNDER = 24;
/** White food: this much warmer than the plate, at least this light, and this far in from the plate's edge. */
const PALE_WARM = 0.06;
const PALE_LIGHT = 0.86;
const PALE_ROOM = 6;
/** Fainter and smoother than this it's only a glow on the plate. */
const GLOW_WARM = 0.165;
const GLOW_ROUGH = 0.011;

export interface Plating {
  /** 1 where it's food. */
  food: Uint8Array;
  /** 1 where the food's own shadow falls. */
  shadow: Uint8Array;
  /** 1 on the old plate right around the food, where its finest detail comes along. */
  keep: Uint8Array;
  /** 1 where the food is about as white as the plate. */
  pale: Uint8Array;
  /** Red, green and blue light, compared with the bare plate. */
  shades: readonly Float32Array[];
  /** How flat the plate looks from where the phone was: 1 from straight above. */
  lean: number;
  /** The plate is round, and its rim was found. */
  round: boolean;
  /** Half the old plate's width, in cells, as far as it was in view. */
  plate: number;
  /** For left, right, top and bottom: the food runs out of the photo there. */
  off: readonly boolean[];
  /** It's certain what's food, so the meal can move to the new plate. */
  fits: boolean;
}

/** Everything the steps below share. */
interface Cells {
  columns: number;
  rows: number;
  count: number;
  /** The cells left, right, above and below each cell; -1 past the edge. */
  beside: Int32Array;
  /** Compared with the bare plate: how bright, how colorful, how green, how blue. */
  level: Float32Array;
  hue: Float32Array;
  leaf: Float32Array;
  cool: Float32Array;
  /** How much a cell differs from the ones around it: 0 is perfectly smooth. */
  bend: Float32Array;
  /** How far inside the plate's outline, in cells. */
  inside: PlateCells['inside'];
  /** From the middle of a round plate (0) to its edge (1); 0 when the plate isn't round. */
  out: Float32Array;
  round: boolean;
  /** 1 on the plate and its shade, on what could be food, past the plate, and on its rim or a bowl's wall. */
  plate: Uint8Array;
  solid: Uint8Array;
  past: Uint8Array;
  wall: Uint8Array;
}

/** Each cell compared with the bare plate near it: its color there, how bright, how colorful, how leafy and how blue. */
export function besidePlate(pixels: Uint8Array, open: Uint8Array, columns: number, rows: number, gains: readonly number[]) {
  const count = columns * rows;
  const toLight = new Float32Array(256);
  for (let v = 0; v < 256; v += 1) toLight[v] = (v / 255) ** 2.2;
  const known = blur(Float32Array.from(open), columns, rows, 14, 2);
  const size = Math.max(open.reduce((sum, v) => sum + v, 0), 1);
  const shades = [0, 1, 2].map((c) => {
    const one = new Float32Array(count);
    const bare = new Float32Array(count);
    let total = 0;
    for (let i = 0; i < count; i += 1) {
      one[i] = toLight[pixels[i * 4 + c]] * gains[c];
      if (open[i] === 1) {
        bare[i] = one[i];
        total += one[i];
      }
    }
    const whole = total / size;
    const close = blur(bare, columns, rows, 14, 2);
    // Where there's no bare plate close by, the whole plate's own white counts.
    for (let i = 0; i < count; i += 1) one[i] /= Math.max((close[i] + whole * 0.04) / (known[i] + 0.04), 0.001);
    return one;
  });
  const [level, hue, leaf, cool] = [0, 1, 2, 3].map(() => new Float32Array(count));
  for (let i = 0; i < count; i += 1) {
    const r = shades[0][i];
    const g = shades[1][i];
    const b = shades[2][i];
    const most = Math.max(r, g, b, 0.001);
    level[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    // Close to black a color is mostly the camera's noise.
    const told = Math.min(1, level[i] / 0.03);
    hue[i] = ((most - Math.min(r, g, b)) / most) * told;
    leaf[i] = Math.max(-1, (g - Math.max(r, b)) / Math.max(g, 0.001)) * told;
    cool[i] = (b - r) / most;
  }
  return { shades, level, hue, leaf, cool };
}

function neighbors(columns: number, rows: number): Int32Array {
  const count = columns * rows;
  const beside = new Int32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const x = i % columns;
    beside[i * 4] = x > 0 ? i - 1 : -1;
    beside[i * 4 + 1] = x < columns - 1 ? i + 1 : -1;
    beside[i * 4 + 2] = i >= columns ? i - columns : -1;
    beside[i * 4 + 3] = i + columns < count ? i + columns : -1;
  }
  return beside;
}

function bends(level: Float32Array, beside: Int32Array): Float32Array {
  return level.map((own, i) => {
    let sum = 0;
    let n = 0;
    for (let k = i * 4; k < i * 4 + 4; k += 1) {
      if (beside[k] < 0) continue;
      sum += level[beside[k]];
      n += 1;
    }
    return Math.abs(sum / n - own) / Math.max(own, 0.02);
  });
}

/** How far a round plate's edge is from the outline that was found, in cells. */
function farFrom({ x, y, r, flat }: RoundPlate, inside: PlateCells['inside'], columns: number, rows: number, tall: number): number {
  let sum = 0;
  let there = 0;
  for (let n = 0; n < 72; n += 1) {
    const turn = (n / 72) * Math.PI * 2;
    const [cx, cy] = [Math.floor(x + Math.cos(turn) * r), Math.floor(y + (Math.sin(turn) * r * flat) / tall)];
    if (cx < 3 || cy < 3 || cx >= columns - 3 || cy >= rows - 3) continue;
    sum += Math.abs(inside[cy * columns + cx]);
    there += 1;
  }
  return there > 24 ? sum / there : 99;
}

/** The glow a carrot throws on the plate next to it: fainter than white food, and perfectly smooth. */
function isGlow(patch: readonly number[], cool: Float32Array, bend: Float32Array): boolean {
  let warm = 0;
  let rough = 0;
  for (const i of patch) {
    warm -= cool[i];
    rough += bend[i];
  }
  return warm < patch.length * GLOW_WARM && rough < patch.length * GLOW_ROUGH;
}

/** The plate and its shade: it goes on from bare plate little by little, just as smooth, only darker or a bit warmer. */
function spreadPlate({ columns, rows, count, beside, level, hue, cool, bend, inside, plate }: Cells): void {
  // Warmer than the plate and not darker: no shadow does that. It's egg white, cheese, rice or cauliflower.
  const pale = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) if (hue[i] < 0.36 && inside[i] > PALE_ROOM && level[i] > PALE_LIGHT && -cool[i] > PALE_WARM + Math.max(0, 1 - level[i]) * 1.2) pale[i] = 1;
  for (const patch of patches(pale, columns, rows)) if (patch.length < 12 || isGlow(patch, cool, bend)) for (const i of patch) pale[i] = 0;
  // Next to white food there can be a glow too, so it's looked at up close as well.
  const [share, warm, rough] = [() => 1, (i: number) => -cool[i], (i: number) => bend[i]].map((of) => blur(Float32Array.from(pale, (v, i) => v * of(i)), columns, rows, 3, 1));
  for (let i = 0; i < count; i += 1) if (pale[i] === 1 && warm[i] < share[i] * GLOW_WARM && rough[i] < share[i] * GLOW_ROUGH) pale[i] = 0;
  const goes = (i: number, j: number) =>
    pale[j] !== 1 &&
    level[j] > 0.14 && hue[j] < 0.36 && bend[j] < 0.05 && Math.abs(level[i] - level[j]) < 0.11 * Math.max(level[i], level[j]) && Math.abs(hue[i] - hue[j]) < 0.035;
  const next: number[] = [];
  const flood = () => {
    while (next.length > 0) {
      const i = next.pop() as number;
      for (let k = i * 4; k < i * 4 + 4; k += 1) {
        const j = beside[k];
        if (j < 0 || plate[j] === 1 || !goes(i, j)) continue;
        plate[j] = 1;
        next.push(j);
      }
    }
  };
  for (let i = 0; i < count; i += 1) if (plate[i] === 1) next.push(i);
  flood();

  // A smooth pale area that runs across the outline is more plate, or a table: food ends where the plate does.
  const smooth = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) if (plate[i] !== 1 && pale[i] !== 1 && hue[i] < 0.32 && level[i] > 0.25 && bend[i] < 0.035) smooth[i] = 1;
  for (const patch of patches(smooth, columns, rows)) {
    if (patch.length < 60 || !patch.some((i) => inside[i] < 1) || !patch.some((i) => inside[i] > 1.5)) continue;
    for (const i of patch) {
      plate[i] = 1;
      next.push(i);
    }
  }
  flood();
}

/** A hard shadow the food throws on the plate: smooth, darker, and hardly any color. It comes along as a shadow, not as food. Gives back how much there was. */
function dropShadows({ columns, rows, count, beside, level, hue, cool, bend, plate, solid }: Cells): number {
  const calm = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    const color = cool[i] > 0 ? 0.42 : level[i] < 0.72 ? 0.46 : 0.17;
    if (solid[i] === 1 && hue[i] < color && level[i] > 0.14 && level[i] < 0.96 && bend[i] < 0.045) calm[i] = 1;
  }
  let thrown = 0;
  for (const patch of patches(calm, columns, rows)) {
    if (patch.length < 8 || patch.reduce((sum, i) => sum + level[i], 0) > patch.length * 0.74) continue;
    // White food has a shaded side too, but it's surrounded by food. A shadow lies on the open plate.
    const own = new Set(patch);
    let edge = 0;
    let onPlate = 0;
    for (const i of patch) {
      for (let k = i * 4; k < i * 4 + 4; k += 1) {
        if (beside[k] < 0 || own.has(beside[k])) continue;
        edge += 1;
        if (plate[beside[k]] === 1) onPlate += 1;
      }
    }
    if (onPlate < edge * 0.3) continue;
    thrown += patch.length;
    for (const i of patch) solid[i] = 0;
  }
  return thrown;
}

/**
 * The same stuff on both sides of the plate's edge: a table when there's a lot
 * of it, food hanging over when there's a little. Gives back which cells were
 * taken for table, and how many of them could just as well be the meal.
 */
function dropTable(cells: Cells, same: (i: number, j: number) => boolean, sideOf: (i: number) => boolean): { eaten: Uint8Array; doubt: number } {
  const { count, beside, hue, leaf, inside, out, round, solid, past } = cells;
  const eaten = new Uint8Array(count);
  const seen = new Uint8Array(count);
  const dull = (i: number) => hue[i] < 0.86 && leaf[i] < 0.1;
  let doubt = 0;
  for (let from = 0; from < count; from += 1) {
    if (seen[from] === 1 || (past[from] !== 1 && !(sideOf(from) && solid[from] === 1 && inside[from] < UNDER && dull(from)))) continue;
    const stuff = [from];
    seen[from] = 1;
    let outside = 0;
    let atSide = 0;
    let deep = 0;
    for (let n = 0; n < stuff.length; n += 1) {
      const i = stuff[n];
      if (past[i] === 1) outside += 1;
      if (sideOf(i)) atSide += 1;
      for (let k = i * 4; k < i * 4 + 4; k += 1) {
        const j = beside[k];
        if (j < 0 || seen[j] === 1 || !same(i, j)) continue;
        if (past[j] !== 1) {
          if (solid[j] !== 1 || !dull(j)) continue;
          if (inside[j] > UNDER || (round && out[j] < 0.97)) {
            deep += 1;
            continue;
          }
        }
        seen[j] = 1;
        stuff.push(j);
      }
    }
    if (outside === stuff.length) continue;
    const table = outside > 150 || atSide > 6;
    if (table && !round) doubt += deep;
    for (const i of stuff) {
      solid[i] = table ? 0 : 1;
      past[i] = table ? 1 : 0;
      if (table) eaten[i] = 1;
    }
  }
  // When what was taken for table goes on into the meal, it wasn't.
  if (!round) {
    for (let i = 0; i < count; i += 1) {
      if (eaten[i] !== 1 || inside[i] <= 3) continue;
      for (let k = i * 4; k < i * 4 + 4; k += 1) if (beside[k] >= 0 && solid[beside[k]] === 1 && same(i, beside[k])) doubt += 1;
    }
  }
  return { eaten, doubt };
}

/** Past a round plate's edge: something without color of its own, up against the table, and not more of the food next to it. */
function dropPastRim({ columns, rows, count, beside, hue, leaf, out, solid, past }: Cells, same: (i: number, j: number) => boolean, sideOf: (i: number) => boolean): void {
  for (let pass = 0; pass < 3; pass += 1) {
    const loose = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) if (solid[i] === 1 && out[i] > 1 && hue[i] < 0.72 && leaf[i] < 0.05) loose[i] = 1;
    for (const patch of patches(loose, columns, rows)) {
      const own = new Set(patch);
      let more = 0;
      let byTable = false;
      for (const i of patch) {
        let goesOn = false;
        if (sideOf(i)) byTable = true;
        for (let k = i * 4; k < i * 4 + 4; k += 1) {
          const j = beside[k];
          if (j < 0) continue;
          if (past[j] === 1) byTable = true;
          if (!own.has(j) && solid[j] === 1 && out[j] <= 1 && same(i, j)) goesOn = true;
        }
        if (goesOn) more += 1;
      }
      if (more > 2 + patch.length * 0.05 || !byTable) continue;
      for (const i of patch) {
        solid[i] = 0;
        past[i] = 1;
      }
    }
  }
}

/** Dull pieces along the outline that hardly belong to the food next to them. Wood, or bread that hangs over? There's no telling. */
function strangers({ columns, rows, count, beside, hue, leaf, inside, solid, past }: Cells, same: (i: number, j: number) => boolean): number {
  const border = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) if (solid[i] === 1 && inside[i] < 14 && hue[i] < 0.72 && hue[i] > 0.12 && leaf[i] < 0.05) border[i] = 1;
  let odd = 0;
  for (const patch of patches(border, columns, rows)) {
    if (patch.length <= 200) continue;
    const own = new Set(patch);
    let edge = 0;
    let table = 0;
    let more = 0;
    for (const i of patch) {
      for (let k = i * 4; k < i * 4 + 4; k += 1) {
        const j = beside[k];
        if (j >= 0 && own.has(j)) continue;
        edge += 1;
        if (j < 0 || past[j] === 1) table += 1;
        else if (solid[j] === 1 && same(i, j)) more += 1;
      }
    }
    if (table > edge * 0.3 && more < edge * 0.15) odd += 1;
  }
  return odd;
}

/** The inside of a bowl, a long smooth dim curve along the edge, and the thin line of the old rim. */
function dropWall({ columns, rows, count, level, hue, leaf, bend, inside, out, round, plate, solid, wall }: Cells): void {
  const curve = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) if (solid[i] === 1 && hue[i] < 0.58 && leaf[i] < 0.06 && level[i] > 0.1 && level[i] < 0.55 && bend[i] < 0.045 && inside[i] < 34) curve[i] = 1;
  for (const patch of patches(curve, columns, rows)) {
    const { long } = sizeOf(patch, columns, rows);
    const byRim = round && patch.length > 12 && patch.every((i) => out[i] > 0.68) && patch.reduce((sum, i) => sum + out[i], 0) > patch.length * 0.82;
    if (!byRim && (long < 55 || patch.length > long * 16)) continue;
    for (const i of patch) {
      solid[i] = 0;
      plate[i] = 1;
      wall[i] = 1;
    }
  }

  const run = (i: number, step: number) => {
    let long = 1;
    for (let j = i + step; j >= 0 && j < count && solid[j] === 1 && long < 5; j += step) long += 1;
    for (let j = i - step; j >= 0 && j < count && solid[j] === 1 && long < 5; j -= step) long += 1;
    return long;
  };
  for (let pass = 0; pass < 2; pass += 1) {
    const thin: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const byRim = round ? out[i] > 0.8 && out[i] < 1.14 : inside[i] < 5;
      if (solid[i] === 1 && byRim && hue[i] < 0.5 && leaf[i] < 0.06 && Math.min(run(i, 1), run(i, columns)) < 4) thin.push(i);
    }
    for (const i of thin) {
      solid[i] = 0;
      wall[i] = 1;
    }
  }
}

function sizeOf(patch: readonly number[], columns: number, rows: number) {
  let left = columns;
  let right = 0;
  let top = rows;
  let bottom = 0;
  for (const i of patch) {
    const x = i % columns;
    const y = (i - x) / columns;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  return { long: Math.hypot(right - left, bottom - top), left, right, top, bottom };
}

/** Goes through what's there piece by piece: food, a glint or a bit of table to leave behind, or something that can't be told. */
function sortPieces({ columns, rows, count, beside, level, hue, leaf, inside, solid, past }: Cells, goesOn: readonly boolean[]): { food: Uint8Array; left: Uint8Array; total: number; odd: number } {
  const food = new Uint8Array(count);
  const left = new Uint8Array(count);
  const pieces = patches(solid, columns, rows);
  const most = pieces.reduce((sum, piece) => Math.max(sum, piece.length), 0);
  const heaps = new Uint8Array(count);
  for (const piece of pieces) if (piece.length > 150) for (const i of piece) heaps[i] = 1;
  const byHeap = near(heaps, columns, rows, 6);
  let total = 0;
  let odd = 0;

  for (const piece of pieces) {
    const size = piece.length;
    if (size < 4) continue;
    let [colorful, deep, green, bright, atSide, cut, onTable] = [0, 0, 0, 0, 0, 0, 0];
    for (const i of piece) {
      const x = i % columns;
      const y = (i - x) / columns;
      colorful += hue[i] / size;
      deep += inside[i] / size;
      green += leaf[i] / size;
      bright += level[i] / size;
      if ((x === 0 && goesOn[0]) || (x === columns - 1 && goesOn[1]) || (y === 0 && goesOn[2]) || (y === rows - 1 && goesOn[3])) cut += 1;
      if (x === 0 || x === columns - 1 || y === 0 || y === rows - 1) atSide += 1;
      const k = i * 4;
      if ([beside[k], beside[k + 1], beside[k + 2], beside[k + 3]].some((j) => j < 0 || past[j] === 1)) onTable += 1;
    }
    const { long } = sizeOf(piece, columns, rows);
    const dull = colorful < 0.4 && green < 0.04;
    const small = size < 40;
    const leave =
      // Light and shade on the plate's own rim: long, thin, colorless, and close to the edge. Or a glint there.
      (dull && deep < (colorful < 0.2 ? 28 : 18) && long > 12 && size < long * (long > 40 ? 6 : 3.5)) ||
      (dull && small && colorful < 0.25 && deep < 16) ||
      (green < 0.04 && (colorful < 0.6 || bright < 0.08) && deep < 30 && long > 6 && size < long * 2.6) ||
      // The part that was read holds the whole meal with room to spare, so something dull that runs out of it is table.
      (colorful < 0.5 && green < 0.04 && bright > 0.15 && size < most && cut > 3) ||
      // A piece of the table: at the photo's side or up against the table, and no color of its own.
      (dull && size < most && deep < 34 && (atSide > 3 || onTable > 6)) ||
      (small && green < 0.04 && colorful < 0.8 && (onTable > 2 || atSide > 0)) ||
      // Whiter than the plate and tiny: a glint.
      (small && colorful < 0.2 && bright > 1.18) ||
      // A pale sliver all by itself is a glint too, or the line of the old rim.
      (size < (bright > 0.6 ? 60 : 24) && colorful < (bright > 0.6 && size >= 24 ? 0.17 : 0.3) && size < Math.max(24, long * 2.4) && !piece.some((i) => byHeap[i] === 1));
    if (leave) {
      for (const i of piece) left[i] = 1;
      continue;
    }
    // Anything else out there could be food, or could be wood.
    if (size < most && size > 10 && green < 0.08 && (deep < 12 ? atSide > 3 || onTable > 6 || (colorful < 0.3 && size > 60) : colorful < 0.8 && (atSide > 3 || onTable > 3))) odd += 1;
    // Long, thin and white, but not at the edge: noodles, or the side of a tray?
    if (colorful < 0.25 && long > 30 && size < long * 8) odd += 1;
    total += size;
    for (const i of piece) food[i] = 1;
  }
  return { food, left, total, odd };
}

/** White food that was taken for plate: warmer than any plate, and it goes on from the food for more than the glow around it. */
function addPale({ columns, rows, count, level, cool, bend, inside, past, wall }: Cells, food: Uint8Array): void {
  const byMeal = near(food, columns, rows, 14);
  const glow = near(food, columns, rows, 4);
  const touching = near(food, columns, rows, 1);
  const white = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    if (food[i] !== 1 && past[i] !== 1 && wall[i] !== 1 && byMeal[i] === 1 && inside[i] > PALE_ROOM && cool[i] < -0.08 && level[i] > 0.9) white[i] = 1;
  }
  for (const patch of patches(white, columns, rows)) {
    if (patch.filter((i) => glow[i] !== 1).length < 6 || !patch.some((i) => touching[i] === 1) || isGlow(patch, cool, bend)) continue;
    for (const i of patch) food[i] = 1;
  }
}

/** How often the outline runs right through something: food just inside it, and more of the same just outside. */
function slicedBy({ columns, rows, level, hue, inside, past }: Cells, food: Uint8Array, eaten: Uint8Array): number {
  let sliced = 0;
  for (let y = 5; y < rows - 5; y += 1) {
    for (let x = 5; x < columns - 5; x += 1) {
      const i = y * columns + x;
      if (inside[i] < 0 || inside[i] >= 1) continue;
      const ax = inside[i + 4] - inside[i - 4];
      const ay = inside[i + columns * 4] - inside[i - columns * 4];
      const size = Math.max(Math.hypot(ax, ay), 0.001);
      const step = Math.round((ay / size) * 4) * columns + Math.round((ax / size) * 4);
      const [a, b] = [i + step, i - step];
      if (food[a] !== 1 || past[b] !== 1 || eaten[b] === 1) continue;
      if (Math.abs(level[a] - level[b]) < 0.3 * Math.max(level[a], level[b], 0.1) && (Math.abs(hue[a] - hue[b]) < 0.2 || Math.max(level[a], level[b]) < 0.08)) sliced += 1;
    }
  }
  return sliced;
}

/**
 * Something as white and as smooth as the plate, a slice of mozzarella or a
 * piece of tofu. All that gives it away is an outline of its own on what looks
 * like bare plate: lighter all the way around, or darker all the way around.
 */
function hasHidden({ columns, rows, count, level, inside, out, past, wall }: Cells, food: Uint8Array): boolean {
  const soft = blur(level, columns, rows, 1, 1);
  const smooth = new Uint8Array(count);
  for (let y = 2; y < rows - 2; y += 1) {
    for (let x = 2; x < columns - 2; x += 1) {
      const i = y * columns + x;
      if (food[i] === 1 || past[i] === 1 || wall[i] === 1 || inside[i] <= 5 || out[i] > 0.97) continue;
      const step = Math.max(soft[i], 0.1) * 0.05;
      if ([2, columns * 2, columns + 1, columns - 1].every((s) => Math.abs(soft[i + s] - soft[i - s]) <= step)) smooth[i] = 1;
    }
  }
  return patches(smooth, columns, rows).some((patch) => {
    if (patch.length < 150) return false;
    const { long, left, right, top, bottom } = sizeOf(patch, columns, rows);
    const [wide, high] = [right - left + 1, bottom - top + 1];
    // Compact, and all of it in view. A rim or a well is a long, thin curve.
    if (patch.length < wide * high * 0.6 || Math.min(wide, high) < 9 || long > columns * 0.6) return false;
    if (left < 3 || top < 3 || right > columns - 4 || bottom > rows - 4) return false;
    const own = new Uint8Array(count);
    let mean = 0;
    for (const i of patch) {
      own[i] = 1;
      mean += level[i] / patch.length;
    }
    const line = near(own, columns, rows, 3);
    const ring = near(own, columns, rows, 6);
    let [all, meal, edge, darker, lighter] = [0, 0, 0, 0, 0];
    for (let i = 0; i < count; i += 1) {
      if (ring[i] !== 1 || line[i] === 1) continue;
      all += 1;
      if (food[i] === 1) meal += 1;
      else if (past[i] === 1 || wall[i] === 1 || inside[i] < 3) edge += 1;
      else if (level[i] < mean * 0.975) darker += 1;
      else if (level[i] > mean * 1.025) lighter += 1;
    }
    return meal < all * 0.4 && edge < all * 0.05 && Math.max(darker, lighter) > (all - meal - edge) * 0.95;
  });
}

/** The shade that's really there: what's darker than the plate, from the food outward. */
function shadowOf({ columns, rows, count, beside, level, hue, inside, out, past, wall }: Cells, food: Uint8Array): Uint8Array {
  const shadow = new Uint8Array(count);
  const byFood = near(food, columns, rows, 11);
  const byPast = near(past, columns, rows, 2);
  const next: number[] = [];
  const grow = (i: number) => {
    if (shadow[i] === 1 || food[i] === 1 || past[i] === 1 || wall[i] === 1 || byFood[i] !== 1 || byPast[i] === 1) return;
    if (level[i] > 0.93 || hue[i] > 0.34 || inside[i] < 3 || out[i] > 0.97) return;
    shadow[i] = 1;
    next.push(i);
  };
  const touching = near(food, columns, rows, 1);
  for (let i = 0; i < count; i += 1) if (touching[i] === 1) grow(i);
  while (next.length > 0) {
    const i = next.pop() as number;
    for (let k = i * 4; k < i * 4 + 4; k += 1) if (beside[k] >= 0) grow(beside[k]);
  }
  return shadow;
}

/**
 * Sorts a photo's cells into food, shadow and everything else. `goesOn` says
 * for left, right, top and bottom whether the photo goes on past the part that
 * was read; `tall` is a cell's height compared with its width.
 */
export function readPlating(pixels: Uint8Array, gains: readonly number[], { open, mess, meal, inside, lights }: PlateCells, columns: number, rows: number, goesOn: readonly boolean[], tall: number): Plating {
  const count = columns * rows;
  const { shades, level, hue, leaf, cool } = besidePlate(pixels, open, columns, rows, gains);

  // A round plate tells where its edge is, and how the phone was held.
  const found = findRound(lights, columns, rows, tall);
  const sure = found !== null && (found.seen > 0.955 || (found.seen > 0.85 && farFrom(found, inside, columns, rows, tall) < 3));
  const round = found !== null && (sure || (found.seen > 0.9 && found.flat > 0.9)) ? found : null;
  const lean = found !== null && sure && found.flat < 0.95 ? Math.max(found.flat, 0.55) : 1;
  const out = new Float32Array(count);
  if (round) for (let i = 0; i < count; i += 1) out[i] = Math.hypot((i % columns) + 0.5 - round.x, ((Math.floor(i / columns) + 0.5 - round.y) * tall) / round.flat) / round.r;

  const beside = neighbors(columns, rows);
  const bend = bends(level, beside);
  const [solid, past, wall] = [0, 1, 2].map(() => new Uint8Array(count));
  const plate = open.map((v, i) => (v === 1 || mess[i] === 1 ? 1 : 0));
  const cells: Cells = { columns, rows, count, beside, level, hue, leaf, cool, bend, inside, out, round: round !== null, plate, solid, past, wall };
  const same = (i: number, j: number) => Math.abs(level[i] - level[j]) < 0.2 * Math.max(level[i], level[j], 0.04) && Math.abs(hue[i] - hue[j]) < 0.07;
  const sideOf = (i: number) => i % columns === 0 || i % columns === columns - 1 || i < columns || i >= count - columns;

  spreadPlate(cells);
  // What isn't plate is food, and past the plate's edge table, unless the color says it's food hanging over.
  for (let i = 0; i < count; i += 1) {
    if (plate[i] === 1) continue;
    if (inside[i] > 1.5 || (meal[i] > 0 && level[i] > 0.012 && (hue[i] > 0.86 || leaf[i] > 0.12))) solid[i] = 1;
    else past[i] = 1;
  }
  const thrown = dropShadows(cells);
  const { eaten, doubt } = dropTable(cells, same, sideOf);
  if (round) dropPastRim(cells, same, sideOf);
  const strange = strangers(cells, same);
  dropWall(cells);
  const { food, left, total, odd } = sortPieces(cells, goesOn);

  addPale(cells, food);

  // Small gaps inside the meal come along as they are: it could be plate, or something just as white, like an egg.
  // A large white area with food all around it could be either too, unless it's cooler than the plate: that's shade.
  const gap = food.map((v, i) => (v === 1 || wall[i] === 1 ? 0 : 1));
  let white = 0;
  for (const patch of patches(gap, columns, rows)) {
    if (patch.length < count * 0.02) for (const i of patch) food[i] = 1;
    else if (!patch.some(sideOf) && patch.reduce((sum, i) => sum + cool[i], 0) < patch.length * 0.02) white += 1;
  }

  // Food that runs out of the photo: there the picture has to end too.
  const cut = [0, 0, 0, 0];
  for (let y = 0; y < rows; y += 1) {
    cut[0] += food[y * columns];
    cut[1] += food[y * columns + columns - 1];
  }
  for (let x = 0; x < columns; x += 1) {
    cut[2] += food[x];
    cut[3] += food[count - columns + x];
  }
  const off = cut.map((v) => v > 3);

  // White food on a white plate: something with edges of its own that wasn't seen as food, or was only seen in scraps.
  const pale = new Uint8Array(count);
  const byMeal = near(food, columns, rows, 14);
  const byEdge = near(food, columns, rows, 2);
  let unsure = 0;
  for (let i = 0; i < count; i += 1) {
    if (food[i] === 1) {
      if (hue[i] < 0.3 && level[i] > 0.72) pale[i] = 1;
    } else if (past[i] !== 1 && mess[i] !== 1 && byMeal[i] === 1 && byEdge[i] !== 1 && inside[i] > 8 && bend[i] > 0.02 && level[i] > 0.7) unsure += 1;
  }
  // The same in a bay between two foods, when it's warmer and lighter than the plate.
  const bays = near(near(food, columns, rows, 9).map((v) => 1 - v), columns, rows, 9);
  let missed = 0;
  for (let i = 0; i < count; i += 1) if (food[i] !== 1 && bays[i] !== 1 && level[i] > 1.02 && -cool[i] > PALE_WARM / 2) missed += 1;
  const scraps = patches(food, columns, rows).filter((patch) => patch.length < 60 && patch.reduce((sum, i) => sum + hue[i], 0) < patch.length * 0.45).length;

  const shadow = shadowOf(cells, food);
  let gloom = 0;
  for (let i = 0; i < count; i += 1) if (shadow[i] === 1) gloom += 1 - Math.min(1, level[i]);

  const byTable = near(past.map((v, i) => (v === 1 || left[i] === 1 || wall[i] === 1 ? 1 : 0)), columns, rows, 3);
  const keep = near(food, columns, rows, 6);
  for (let i = 0; i < count; i += 1) if (byTable[i] === 1 || mess[i] === 1 || inside[i] < 9 || out[i] > 0.9) keep[i] = food[i];

  const certain = doubt < 12 && slicedBy(cells, food, eaten) < 12 && scraps < 12 && unsure < 800 && strange === 0 && odd === 0 && white === 0 && missed < 300;
  const whole = !off.some((v, n) => v && goesOn[n]) && !(off[0] && off[1]) && !(off[2] && off[3]);
  // A plate that isn't round counts as a round one of the same size.
  const plateSize = round ? round.r : Math.sqrt((inside.reduce((sum, v) => sum + (v > 0 ? 1 : 0), 0) * tall) / (Math.PI * lean));
  const fits = total > count * 0.03 && certain && whole && gloom < total * 0.15 && thrown < total * 0.1 && !hasHidden(cells, food);
  return { food, shadow, keep, pale, shades, lean, round: round !== null, plate: plateSize, off, fits };
}
