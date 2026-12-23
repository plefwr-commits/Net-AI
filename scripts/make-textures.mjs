// Draws the app's materials (assets/textures/*.jpg): the white marble behind
// every page, the gold plate on the main button and the big cards, and the grey
// marble on the quiet ones. The blush look has a marble and a quiet stone of its
// own: the same marble in a wash of blush, and rose clay. Nothing here is a photo: each is noise
// turned into color through a ramp of measured marble and gold tones, light to
// dark, so the materials and src/theme/tokens.ts stay one family. Run with
// `node scripts/make-textures.mjs` after changing a ramp below.

import { mkdirSync } from 'node:fs';

import Jimp from 'jimp-compact';

/** Dark to light. The gold ramp starts where dark text still reads on it. */
const RAMP = {
  marble: ['#D1C9B8', '#DAD3C5', '#DFDACE', '#E2DED4', '#E4E2DA', '#E6E5E0', '#E9E7E2'],
  gold: ['#A97725', '#B3832C', '#BD8D34', '#CCA13F', '#D3AA4A', '#D9B259', '#DEB767'],
  stone: ['#9F988F', '#AAA59E', '#B5B0A8', '#C0BCB3', '#CBC6C1', '#D4CEC1'],
  rose: ['#D0A18F', '#D9B09F', '#E1BBAB', '#E9C6B8', '#EFD1C5', '#F4DCD1'],
};

/** Morning light on the marble, from the top of the page to its foot: where, which color, how strong. */
const WASH = {
  blush: [
    [0, '#FBE2D6', 0.8],
    [0.45, '#FBEEE2', 0.56],
    [1, '#F9EDE1', 0.62],
  ],
};

/** Gradient noise on a shuffled grid, the same picture every run. */
function noise(seed) {
  const p = Uint8Array.from({ length: 256 }, (_, i) => i);
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const at = (x, y) => p[(p[x & 255] + y) & 255];
  const slope = (h, x, y) => {
    const a = (h / 256) * Math.PI * 2;
    return Math.cos(a) * x + Math.sin(a) * y;
  };
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const [xi, yi] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - xi, y - yi];
    const [u, v] = [ease(fx), ease(fy)];
    const top = slope(at(xi, yi), fx, fy) * (1 - u) + slope(at(xi + 1, yi), fx - 1, fy) * u;
    const low = slope(at(xi, yi + 1), fx, fy - 1) * (1 - u) + slope(at(xi + 1, yi + 1), fx - 1, fy - 1) * u;
    return (top * (1 - v) + low * v) * 1.5;
  };
}

function layers(n, x, y, count) {
  let [sum, gain, scale] = [0, 0.5, 1];
  for (let i = 0; i < count; i++) {
    sum += n(x * scale, y * scale) * gain;
    gain *= 0.5;
    scale *= 2.03;
  }
  return sum;
}

const rgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const clamp = (v) => Math.min(1, Math.max(0, v));

/** 0..1 along a ramp, dark to light. */
function tone(ramp, t) {
  const at = clamp(t) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(at));
  return ramp[i].map((c, k) => c + (ramp[i + 1][k] - c) * (at - i));
}

/** Thin where two warped layers of noise cross zero: how marble cracks and fills. */
function vein(n, x, y, width) {
  return clamp(1 - Math.abs(layers(n, x, y, 4)) / width);
}

/** Marble runs in one direction: far along the slant, close together across it. */
function slant(x, y, wx, wy, along, across) {
  return [(x * 0.53 + y * 0.85 + wx) * along, (x * 0.85 - y * 0.53 + wy) * across];
}

const PAINT = {
  marble(n, x, y) {
    const [wx, wy] = [layers(n, x * 0.8 + 9, y * 0.8, 3) * 0.5, layers(n, x * 0.8, y * 0.8 + 31, 4) * 0.42];
    const cloud = 0.8 + layers(n, ...slant(x, y, wx, wy, 0.6, 1.5), 5) * 0.62;
    // A few long veins: a wide warm stain with a fine line down its middle, fading in and out.
    const here = clamp(0.3 + layers(n, x * 0.6 + 50, y * 0.6 + 8, 2) * 2.4);
    const [a, b] = slant(x + 3, y + 17, wx, wy, 0.26, 0.95);
    return cloud - (vein(n, a, b, 0.11) ** 1.5 * 0.4 + vein(n, a, b, 0.012) * 0.3) * here;
  },
  gold(n, x, y) {
    // Hand-laid gold: light falls across it on a slant, the leaf is a little
    // uneven, and a fine grain runs the way it was brushed.
    const [wx, wy] = [layers(n, x * 1.2 + 3, y * 1.2, 3), layers(n, x * 1.2, y * 1.2 + 14, 3)];
    const light = 0.42 - (x * 0.05 + y * 0.05);
    const across = x * 0.62 + y * 0.78 + wx * 0.34;
    const shine = Math.exp(-(((across - 0.62) / 0.3) ** 2)) * 0.34 + Math.exp(-(((across - 1.72) / 0.22) ** 2)) * 0.26;
    const leaf = layers(n, x * 0.9 + wx * 0.6, y * 1.3 + wy * 0.6, 3) * 0.24 + layers(n, x * 5, y * 7, 3) * 0.05;
    const grain = n(x * 2.2, y * 150) * 0.06 + n(x * 6 + 40, y * 320) * 0.04;
    return light + shine + leaf + grain;
  },
  stone(n, x, y) {
    const [wx, wy] = [layers(n, x * 0.9 + 21, y * 0.9, 3) * 0.5, layers(n, x * 0.9, y * 0.9 + 5, 4) * 0.45];
    const cloud = 0.6 + layers(n, ...slant(x, y, wx, wy, 0.8, 2.1), 5) * 0.8;
    const [a, b] = slant(x + 60, y + 2, wx, wy, 0.32, 1.2);
    const [c, d] = slant(x + 11, y + 44, wx, wy, 0.4, 1.6);
    return cloud - vein(n, a, b, 0.05) ** 1.5 * 0.34 + vein(n, c, d, 0.014) * 0.28;
  },
};

/** The wash at one height, 0 (top) to 1. */
function washAt(stops, t) {
  const i = Math.min(stops.length - 2, stops.findLastIndex(([at]) => at <= t));
  const [[from, a, strong], [to, b, weak]] = [stops[i], stops[i + 1]];
  const k = (t - from) / (to - from);
  return { light: rgb(a).map((c, j) => c + (rgb(b)[j] - c) * k), strength: strong + (weak - strong) * k };
}

async function draw(name, width, height, unit, seed, quality, { paint = name, tones = name } = {}) {
  const n = noise(seed);
  const ramp = RAMP[tones].map(rgb);
  const image = await new Promise((done, fail) => new Jimp(width, height, (error, made) => (error ? fail(error) : done(made))));
  const { data } = image.bitmap;
  for (let y = 0; y < height; y++) {
    const wash = WASH[name] ? washAt(WASH[name], y / height) : null;
    for (let x = 0; x < width; x++) {
      const stone = tone(ramp, PAINT[paint](n, x / unit, y / unit));
      const [r, g, b] = wash ? stone.map((c, k) => c + (wash.light[k] - c) * wash.strength) : stone;
      const i = (y * width + x) * 4;
      [data[i], data[i + 1], data[i + 2], data[i + 3]] = [r, g, b, 255];
    }
  }
  await image.quality(quality).writeAsync(`assets/textures/${name}.jpg`);
}

mkdirSync('assets/textures', { recursive: true });
await Promise.all([
  draw('marble', 860, 1864, 430, 71, 84),
  draw('gold', 1080, 810, 540, 23, 84),
  draw('stone', 1080, 810, 540, 47, 84),
  draw('blush', 860, 1864, 430, 71, 88, { paint: 'marble', tones: 'marble' }),
  draw('rose', 1080, 810, 540, 47, 84, { paint: 'stone', tones: 'rose' }),
]);
