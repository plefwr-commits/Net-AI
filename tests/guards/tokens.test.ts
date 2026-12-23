import fs from 'node:fs';
import path from 'node:path';

// @ts-expect-error -- no types ship with it
import Jimp from 'jimp-compact';

import { celebration, color, FIRST_LOOK, fontSize, gradient, LOOKS, lookTokens, opacity, palette, readable, readableBig, themes, wear, withOpacity } from '@/theme/tokens.ts';

function parse(value: string): { r: number; g: number; b: number } {
  if (value.startsWith('#')) {
    const n = Number.parseInt(value.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value);
  if (!m) throw new Error(`Unparseable color ${value}`);
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
}

function hsl({ r, g, b }: { r: number; g: number; b: number }) {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

// The tokens change with the look, so these are read inside each test.
const allColors = () => [
  ...Object.values(palette),
  ...Object.values(color),
  ...Object.values(gradient).flat(),
  ...celebration,
  ...Object.values(themes).flatMap((t) => [...t.energy, t.tip]),
];

/** A see-through color laid on a solid one. */
function over(top: string, bottom: string): { r: number; g: number; b: number } {
  const alpha = Number(/rgba\(.*,\s*([\d.]+)\)/.exec(top)?.[1] ?? 1);
  const [f, k] = [parse(top), parse(bottom)];
  return { r: f.r * alpha + k.r * (1 - alpha), g: f.g * alpha + k.g * (1 - alpha), b: f.b * alpha + k.b * (1 - alpha) };
}

/** WCAG contrast, 1 to 21. */
function contrast(text: string, surface: string): number {
  const light = ({ r, g, b }: { r: number; g: number; b: number }) => {
    const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const [one, two] = [light(over(text, surface)), light(parse(surface))];
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

const surfaces = () => [color.background, color.surface, color.surfaceRaised, color.tile, palette.tileButter, palette.tileSand, color.chosen];

afterAll(() => wear(FIRST_LOOK));

describe.each(LOOKS)('design tokens, the %s look', (look) => {
  beforeAll(() => wear(look));

  it('is all warm: every color is a marble, a gold, a bronze, a near-black, or (in the blush look) a blush', () => {
    for (const value of allColors()) {
      const { r, g, b } = parse(value);
      const { h, s } = hsl({ r, g, b });
      // Never a cold grey: red leads, blue trails, even in the quietest marble.
      expect({ value, warm: r >= g && g >= b && r > b }).toEqual({ value, warm: true });
      // Anything with real color in it is gold, or blush, peach and butter. Never pink enough to be red or purple.
      if (s >= 0.25) expect({ value, gold: h >= (look === 'blush' ? 12 : 25) && h <= 50 }).toEqual({ value, gold: true });
    }
    const names = [...Object.keys(palette), ...Object.keys(color)].join(' ');
    expect(names).not.toMatch(/red|error|danger|warn|grey|gray|purple/i);
  });

  it('is a light marble page with near-black text', () => {
    expect(color.background).toBe(palette.marble);
    expect(color.text).toBe(palette.ink);
    expect(hsl(parse(color.background)).l).toBeGreaterThan(0.86);
    expect(hsl(parse(color.surface)).l).toBeGreaterThan(hsl(parse(color.background)).l);
    expect(hsl(parse(color.text)).l).toBeLessThan(0.12);
  });

  it('keeps every text color easy to read on every surface', () => {
    const texts = { text: color.text, textSecondary: color.textSecondary, textQuiet: color.textQuiet };
    const tones = [color.accent, color.protein, color.swap, color.energy, color.gold, color.fiber, color.freeze];
    for (const surface of surfaces()) {
      for (const [name, value] of Object.entries(texts)) expect({ name, surface, ok: contrast(value, surface) >= 4.5 }).toEqual({ name, surface, ok: true });
      for (const value of tones) expect({ value, surface, ok: contrast(readable(value), surface) >= 4.5 }).toEqual({ value, surface, ok: true });
      // Large gold titles and numbers may shine a step brighter.
      for (const value of [color.accent, color.protein, color.gold]) expect(contrast(readableBig(value), surface)).toBeGreaterThanOrEqual(3.5);
      // Placeholders and quiet icons.
      expect(contrast(color.textMuted, surface)).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps every fill light enough for the dark text on it', () => {
    const fills = [color.primary, color.primaryPressed, color.chosen, ...Object.values(gradient).flat()].filter((c) => c.startsWith('#'));
    for (const value of fills) expect({ value, ok: contrast(color.onPrimary, value) >= 4.5 }).toEqual({ value, ok: true });
  });

  it('keeps the marble and gold materials the same tones as the tokens, and light enough for dark text', async () => {
    const near = look === 'blush' ? { blush: color.background, gold: color.primary, rose: palette.stoneLight } : { marble: color.background, gold: color.primary, stone: palette.stoneLight };
    for (const [name, token] of Object.entries(near)) {
      const image = await Jimp.read(path.join(process.cwd(), `assets/textures/${name}.jpg`));
      const { data } = image.bitmap;
      const sum = [0, 0, 0];
      let darkest = '#FFFFFF';
      let count = 0;
      for (let i = 0; i < data.length; i += 4 * 97) {
        const px = `rgb(${data[i]}, ${data[i + 1]}, ${data[i + 2]})`;
        if (contrast(color.text, px) < contrast(color.text, darkest)) darkest = px;
        for (let k = 0; k < 3; k++) sum[k]! += data[i + k]!;
        count += 1;
      }
      const want = parse(token);
      const off = Math.max(...[want.r, want.g, want.b].map((v, k) => Math.abs(v - sum[k]! / count)));
      expect({ name, near: off <= 18 }).toEqual({ name, near: true });
      expect({ name, readable: contrast(color.text, darkest) >= 4.4 }).toEqual({ name, readable: true });
    }
    // Small quiet labels and links sit right on the page, veins and all.
    for (const value of [color.textQuiet, readable(color.accent)]) expect(contrast(value, palette.marbleDeep)).toBeGreaterThanOrEqual(4.5);
  });

  it("reads on the watch's dark screen too", () => {
    for (const value of [color.onDark, color.gold]) expect(contrast(value, color.dark)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the report easy to read on its paper', () => {
    const inks = [color.printInk, color.printInkSoft, color.printAccent, color.printProtein, color.printFiber, color.printPlant, color.printSleep, color.printEnergy, color.printMood, color.printGut];
    for (const value of inks) expect({ value, ok: contrast(value, color.printPaper) >= 4.5 && contrast(value, color.printTint) >= 4.5 }).toEqual({ value, ok: true });
  });

  it('gives energy, protein and swaps their own gradients', () => {
    expect(gradient.energy).toEqual([color.energy, color.energyEnd]);
    expect(gradient.protein).toEqual([color.ringFill, color.ringFillEnd]);
    expect(gradient.primary[0]).toBe(color.primary);
  });

  it('makes disabled and placeholder text the text color at 50%', () => {
    expect(opacity.muted).toBe(0.5);
    expect(color.textMuted).toBe(withOpacity(palette.ink, 0.5));
  });

  it('keeps energy one color at every level: there is no over-max color', () => {
    expect(color.orbFill).toBe(color.energyEnd);
    expect(Object.keys(color).filter((k) => /over|alert/i.test(k))).toEqual([]);
  });

  it('never sets text below 13px', () => {
    for (const size of Object.values(fontSize)) expect(size).toBeGreaterThanOrEqual(13);
  });

  it('keeps the app config background equal to the token of the look everyone starts in', () => {
    const appConfig = fs.readFileSync(path.join(process.cwd(), 'app.config.ts'), 'utf8');
    expect(/const BACKGROUND = '(#[0-9A-Fa-f]{6})'/.exec(appConfig)?.[1]).toBe(lookTokens(FIRST_LOOK).color.background);
  });
});
