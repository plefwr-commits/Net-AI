import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Every screen that isn't a tab has its way out at the top left (Screen's back
// or close), so nobody has to hunt for a link at the foot of a page.

const APP = join(__dirname, '../../src/app');
const SRC = join(__dirname, '../../src');

function routes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '(tabs)' ? [] : routes(path);
    return /^(_layout|\+)/.test(entry.name) ? [] : [path];
  });
}

/** Screens that are a moment of their own: the first page, the plan's reveal, and the week's story (which has its own cross). */
const OWN_WAY = ['screens/setup/WelcomeScreen.tsx', 'screens/setup/RevealStep.tsx', 'screens/wrapped/WeekWrappedScreen.tsx'];

describe('a way out of every screen', () => {
  const screens = routes(APP).flatMap((path) => {
    const from = /from '@\/(screens\/[^']+)'/.exec(readFileSync(path, 'utf8'));
    return from ? [from[1]] : [];
  });

  it('finds the screens', () => expect(screens.length).toBeGreaterThan(35));

  it.each([...new Set(screens)].filter((s) => !OWN_WAY.includes(s)))('%s has one', (screen) => {
    expect(readFileSync(join(SRC, screen), 'utf8')).toMatch(/\b(back|close)=\{/);
  });
});
