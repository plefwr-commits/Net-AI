/** A round plate as the phone saw it: its middle and half its width, in cells, and how flat it looks (1 from straight above). */
export interface RoundPlate {
  x: number;
  y: number;
  r: number;
  flat: number;
  /** How much of the rim that's in the photo was really seen, 0 to 1. */
  seen: number;
  /** How much of the rim is in the photo at all. */
  there: number;
}

const TURNS = 72;
const TRIES = 1800;
const NUDGES = 260;

/** Solves four equations with four unknowns; null when there's no single answer. */
function solve(rows: number[][]): number[] | null {
  for (let i = 0; i < 4; i += 1) {
    let best = i;
    for (let k = i + 1; k < 4; k += 1) if (Math.abs(rows[k][i]) > Math.abs(rows[best][i])) best = k;
    if (Math.abs(rows[best][i]) < 1e-9) return null;
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let k = 0; k < 4; k += 1) {
      if (k === i) continue;
      const times = rows[k][i] / rows[i][i];
      for (let j = i; j < 5; j += 1) rows[k][j] -= times * rows[i][j];
    }
  }
  return rows.map((row, i) => row[4] / row[i]);
}

/**
 * Looks for the rim of a round plate: the ellipse with a real edge along most
 * of it. `tall` is a cell's height compared with its width. Null when there
 * isn't one that's certain, for a square plate or one that runs out of the photo.
 */
export function findRound(level: Float32Array, columns: number, rows: number, tall: number): RoundPlate | null {
  const count = columns * rows;
  const across = new Float32Array(count);
  const down = new Float32Array(count);
  const edge = new Uint8Array(count);
  const points: number[] = [];
  for (let y = 2; y < rows - 2; y += 1) {
    for (let x = 2; x < columns - 2; x += 1) {
      const i = y * columns + x;
      const size = Math.max(level[i - 1], level[i + 1], level[i - columns], level[i + columns], 0.08);
      across[i] = (level[i + 1] - level[i - 1]) / size;
      down[i] = (level[i + columns] - level[i - columns]) / size / tall;
      const steep = Math.hypot(across[i], down[i]);
      if (steep < 0.045) continue;
      edge[i] = 1;
      if (level[i] > 0.2) points.push(i);
    }
  }
  if (points.length < 60) return null;

  let seed = 7;
  const pick = () => {
    seed = (seed * 48271) % 2147483647;
    return points[seed % points.length];
  };
  /** How much of it has an edge that runs the right way. */
  const check = (x0: number, y0: number, rx: number, ry: number): { seen: number; there: number } => {
    let there = 0;
    let hits = 0;
    for (let n = 0; n < TURNS; n += 1) {
      const turn = (n / TURNS) * Math.PI * 2;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const nx = c / rx;
      const ny = s / ry;
      const size = Math.hypot(nx, ny);
      let inFrame = false;
      let hit = false;
      for (let k = -1; k <= 1; k += 1) {
        const x = Math.floor(x0 + c * rx + (nx / size) * k);
        const y = Math.floor((y0 + s * ry + (ny / size) * k) / tall);
        if (x < 2 || y < 2 || x >= columns - 2 || y >= rows - 2) continue;
        inFrame = true;
        const i = y * columns + x;
        if (edge[i] !== 1) continue;
        const along = Math.abs(across[i] * nx + down[i] * ny) / size;
        if (along > 0.9 * Math.hypot(across[i], down[i])) hit = true;
      }
      if (inFrame) there += 1;
      if (hit) hits += 1;
    }
    return { seen: there > 0 ? hits / there : 0, there: there / TURNS };
  };

  const middle = (rows * tall) / 2;
  /** How good a rim it would make; 0 when it can't be one. */
  const score = ([x, y, r, flat]: readonly number[]): number => {
    if (flat < 0.5 || flat > 1.06 || r < columns * 0.24 || r > columns * 0.8) return 0;
    if (Math.abs(x - columns / 2) > columns * 0.35 || Math.abs(y - middle) > columns * 0.35) return 0;
    const { seen, there } = check(x, y, r, r * flat);
    // A plate has rings inside its rim; the outermost one is the plate.
    return there < 0.45 ? 0 : seen * Math.sqrt(there) * (0.75 + (r / columns) * 0.6);
  };

  // Four points of an edge make an ellipse. The ones that fit best are then nudged into place.
  const kept: { at: number[]; score: number }[] = [];
  for (let n = 0; n < TRIES; n += 1) {
    const found = solve(
      [0, 1, 2, 3].map(() => {
        const i = pick();
        const x = (i % columns) / columns - 0.5;
        const y = (Math.floor(i / columns) * tall) / columns - 0.5;
        return [x * x, y * y, x, y, 1];
      }),
    );
    if (!found) continue;
    const [a, b, c, d] = found;
    if (!(a > 0) || !(b > 0)) continue;
    const [x0, y0] = [-c / (2 * a), -d / (2 * b)];
    const at = [(x0 + 0.5) * columns, (y0 + 0.5) * columns, Math.sqrt((1 + a * x0 * x0 + b * y0 * y0) / a) * columns, Math.sqrt(a / b)];
    const now = score(at);
    if (now <= (kept.length < 5 ? 0 : kept[4].score)) continue;
    kept.push({ at, score: now });
    kept.sort((one, two) => two.score - one.score);
    kept.length = Math.min(kept.length, 5);
  }
  const jump = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  for (const one of kept) {
    for (let n = 0; n < NUDGES; n += 1) {
      const far = 5 * (1 - n / NUDGES) + 0.4;
      const at = [one.at[0] + jump() * far, one.at[1] + jump() * far, one.at[2] + jump() * far, one.at[3] + jump() * far * 0.012];
      const now = score(at);
      if (now > one.score) [one.at, one.score] = [at, now];
    }
  }
  kept.sort((one, two) => two.score - one.score);
  if (kept.length === 0) return null;
  const [x, y, r, flat] = kept[0].at;
  const { seen, there } = check(x, y, r, r * flat);
  return { x, y: y / tall, r, flat: Math.min(1, flat), seen, there };
}
