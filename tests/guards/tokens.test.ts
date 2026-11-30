import fs from 'node:fs';
import path from 'node:path';

import { celebration, color, fontSize, gradient, opacity, palette, withOpacity } from '@/theme/tokens.ts';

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

const allColors = [...Object.values(palette), ...Object.values(color), ...Object.values(gradient).flat(), ...celebration];

describe('design tokens', () => {
  it('has no grey anywhere', () => {
    for (const value of allColors) expect({ value, saturation: hsl(parse(value)).s >= 0.2 }).toEqual({ value, saturation: true });
  });

  it('has no purple and no red or warning colors', () => {
    for (const value of allColors) {
      const { h, s } = hsl(parse(value));
      expect({ value, purple: h >= 255 && h <= 335 }).toEqual({ value, purple: false });
      expect({ value, red: s > 0.3 && (h >= 340 || h < 25) }).toEqual({ value, red: false });
    }
    const names = [...Object.keys(palette), ...Object.keys(color)].join(' ');
    expect(names).not.toMatch(/red|error|danger|warn|grey|gray|purple/i);
  });

  it('is a dark green-tinted night with light text', () => {
    expect(color.background).toBe(palette.ink900);
    expect(color.text).toBe(palette.snow);
    expect(hsl(parse(color.background)).l).toBeLessThan(0.1);
    expect(hsl(parse(color.background)).h).toBeGreaterThan(120);
    expect(hsl(parse(color.background)).h).toBeLessThan(170);
    expect(hsl(parse(color.text)).l).toBeGreaterThan(0.9);
  });

  it('gives energy, protein and swaps their own gradients', () => {
    expect(gradient.energy).toEqual([color.energy, color.energyEnd]);
    expect(gradient.protein).toEqual([color.ringFill, color.ringFillEnd]);
    expect(gradient.primary[0]).toBe(color.primary);
  });

  it('makes disabled and placeholder text the text color at 50%', () => {
    expect(opacity.muted).toBe(0.5);
    expect(color.textMuted).toBe(withOpacity(palette.snow, 0.5));
  });

  it('keeps energy one color at every level: there is no over-max color', () => {
    expect(color.orbFill).toBe(color.energyEnd);
    expect(Object.keys(color).filter((k) => /over|alert/i.test(k))).toEqual([]);
  });

  it('never sets text below 13px', () => {
    for (const size of Object.values(fontSize)) expect(size).toBeGreaterThanOrEqual(13);
  });

  it('keeps the app config background equal to the token', () => {
    const appConfig = fs.readFileSync(path.join(process.cwd(), 'app.config.ts'), 'utf8');
    expect(/const BACKGROUND = '(#[0-9A-Fa-f]{6})'/.exec(appConfig)?.[1]).toBe(color.background);
  });
});
