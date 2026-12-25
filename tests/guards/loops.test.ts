// In a browser an `Animated.loop` around one animation plays once and stops, so
// the web link had lights that went out and rays that stood still. `loopOf`
// repeats on every platform. A loop around a sequence was never the problem.

import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const PLAYS_ONCE = /Animated\.loop\(\s*Animated\.(timing|spring|decay)\(/;

it('repeats one animation with loopOf, so it repeats on the web too', () => {
  expect(PLAYS_ONCE.test('Animated.loop(\n  Animated.timing(run, {}))')).toBe(true);
  expect(PLAYS_ONCE.test('Animated.loop(Animated.sequence([Animated.timing(run, {})]))')).toBe(false);
  expect(files(SRC).filter((f) => PLAYS_ONCE.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(SRC, f))).toEqual([]);
});
