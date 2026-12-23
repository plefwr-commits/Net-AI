// DESIGN.md's rules, kept true: flat chrome, no screen glows, three weights,
// one row component for the way into another screen.

import fs from 'node:fs';
import path from 'node:path';

import { fontFamily, gradient, LOOKS, lookTokens } from '@/theme/tokens.ts';

const SRC = path.join(process.cwd(), 'src');

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return files(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const sources = files(SRC).map((file) => ({ file: path.relative(process.cwd(), file), text: fs.readFileSync(file, 'utf8') }));
const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('design rules', () => {
  it('draws cards, buttons, rows and the tab bar flat, with no gradient or glow', () => {
    for (const rel of ['src/components/Card.tsx', 'src/components/Buttons.tsx', 'src/components/LinkRow.tsx', 'src/components/IconTile.tsx', 'src/app/(tabs)/_layout.tsx']) {
      const text = read(rel);
      expect({ rel, gradient: /expo-linear-gradient/.test(text) }).toEqual({ rel, gradient: false });
      expect({ rel, glow: /shadowColor/.test(text) }).toEqual({ rel, glow: false });
    }
    expect(gradient.card[0]).toBe(gradient.card[1]);
  });

  it("draws Home's cards and rings flat too", () => {
    const home = [
      ...sources.filter((s) => s.file.startsWith('src/screens/home/')).map((s) => s.file),
      'src/screens/firstWeek/FirstWeekCard.tsx',
      'src/screens/comeback/ComebackCard.tsx',
      'src/screens/garden/GardenHome.tsx',
      'src/navigation/QuickAddSheet.tsx',
      'src/components/MiniOrb.tsx',
      'src/components/EnergyRings.tsx',
    ];
    for (const rel of home) {
      const text = read(rel);
      expect({ rel, gradient: /expo-linear-gradient/.test(text) }).toEqual({ rel, gradient: false });
      // A floating toast may cast a dark shadow; nothing glows in a color.
      const glows = [...text.matchAll(/shadowColor: ([\w.]+)/g)].map((m) => m[1]).filter((c) => c !== 'color.shadow');
      expect({ rel, glows }).toEqual({ rel, glows: [] });
    }
  });

  it('makes every page marble and the one main button brushed gold', () => {
    expect(read('src/components/Screen.tsx')).toMatch(/<Marble \/>/);
    expect(read('src/components/Buttons.tsx')).toMatch(/<Plate dim/);
    // The metal is for the main button and the big feature cards, never a plain card or row.
    for (const rel of ['src/components/Card.tsx', 'src/components/LinkRow.tsx', 'src/components/IconTile.tsx']) expect(read(rel)).not.toMatch(/Plate/);
  });

  it('gives the navigators our colors, so no default border or flash shows', () => {
    const root = read('src/app/_layout.tsx');
    expect(root).toMatch(/<ThemeProvider value=\{navigationTheme\(\)\}>/);
    expect(root).toMatch(/border: color\.border/);
    expect(root).toMatch(/background: color\.background/);
  });

  it('keeps the glow for full-screen moments only', () => {
    expect(read('src/components/Screen.tsx')).not.toMatch(/Ambient|glow/);
    const users = sources.filter((s) => /<Ambient\b/.test(s.text)).map((s) => s.file);
    for (const file of users) expect({ file, moment: /Moment(Host)?\.tsx$/.test(file) }).toEqual({ file, moment: true });
  });

  it('uses three weights, never the heaviest', () => {
    expect(Object.keys(fontFamily)).not.toContain('extrabold');
    for (const s of sources) expect({ file: s.file, extrabold: /extrabold|ExtraBold/.test(s.text) }).toEqual({ file: s.file, extrabold: false });
  });

  it.each(LOOKS)('edges cards with one quiet hairline, never a feature color (%s)', (look) => {
    const { color: c, palette: p } = lookTokens(look);
    expect(c.border.startsWith('rgba(')).toBe(true);
    // Old gold on the white marble, a peach gold on the blush.
    expect(c.border).toContain(String(Number.parseInt(p.edge.slice(1, 3), 16)));
    expect(read('src/components/Card.tsx')).not.toMatch(/accent/);
  });

  it.each(LOOKS)('keeps full gold for the one main button: a chosen chip is champagne or blush (%s)', (look) => {
    const { color: c, palette: p } = lookTokens(look);
    expect(c.accent).toBe(c.primary);
    expect(c.chosen).toBe(p.chosen);
    expect(c.chosen).not.toBe(c.primary);
  });
});
