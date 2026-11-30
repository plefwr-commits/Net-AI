import fs from 'node:fs';
import path from 'node:path';

import { color, fontSize, opacity, palette, withOpacity } from '@/theme/tokens.ts';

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

const allColors = [...Object.values(palette), ...Object.values(color)];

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

  it('uses the forest, cream, mint and amber roles', () => {
    expect(color.background).toBe(palette.forest900);
    expect(color.text).toBe(palette.cream);
    expect(color.accent).toBe(palette.mint);
    expect(color.primary).toBe(palette.amber);
    expect(hsl(parse(color.background)).l).toBeLessThan(0.2);
    expect(hsl(parse(color.background)).h).toBeGreaterThan(120);
    expect(hsl(parse(color.background)).h).toBeLessThan(170);
  });

  it('makes disabled and placeholder text cream at 50%', () => {
    expect(opacity.muted).toBe(0.5);
    expect(color.textMuted).toBe(withOpacity(palette.cream, 0.5));
    expect(color.primaryDisabled).toBe(color.textMuted);
  });

  it('keeps the orb mint at every level: there is no over-max color', () => {
    expect(color.orbFill).toBe(palette.mint);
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
