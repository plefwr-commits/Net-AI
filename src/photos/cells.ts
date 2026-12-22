// Small tools for pictures read as a grid of cells.

/** Every cell within `reach` of a marked one, measured in two sweeps. */
export function near(marked: Uint8Array, columns: number, rows: number, reach: number): Uint8Array {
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

/** Every connected patch of marked cells. */
export function patches(marked: Uint8Array, columns: number, rows: number): number[][] {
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

/** Averages each cell with its neighbors, `times` over: a soft edge for a shadow. */
export function blur(from: Float32Array, columns: number, rows: number, reach: number, times: number): Float32Array {
  let now = from;
  const share = 1 / (reach * 2 + 1);
  for (let n = 0; n < times * 2; n += 1) {
    const next = new Float32Array(now.length);
    const [step, length, lines, jump] = n % 2 === 0 ? [1, columns, rows, columns] : [columns, rows, columns, 1];
    for (let line = 0; line < lines; line += 1) {
      const start = line * jump;
      let sum = 0;
      for (let k = -reach; k < length; k += 1) {
        if (k + reach < length) sum += now[start + (k + reach) * step];
        if (k - reach - 1 >= 0) sum -= now[start + (k - reach - 1) * step];
        if (k >= 0) next[start + k * step] = sum * share;
      }
    }
    now = next;
  }
  return now;
}
