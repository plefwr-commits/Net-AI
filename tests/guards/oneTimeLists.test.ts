// A Map's values(), keys() and entries() can be walked through once. The React
// Compiler keeps what a screen works out between redraws, so a second redraw
// would find the list already used up and show zeros (the GLP-1 shield did:
// it fell to 0g the moment it filled). So a screen, hook or helper never hands
// one on: it makes a list of it ([...map.values()]) or walks it on the spot.

import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** The start of each values()/keys()/entries() expression that isn't used up right there. */
export function handedOn(source: string): string[] {
  return source.split('\n').filter((line) => {
    if (/^\s*(\/\/|\*)/.test(line)) return false;
    const whole = line.replace(/\bObject\.(values|keys|entries)\(/g, 'list(');
    const calls = whole.match(/\.(values|keys|entries)\(\)/g)?.length ?? 0;
    const used = whole.match(/(?:\[\.\.\.|Array\.from\(|\bof )(?:(?!\.\.\.|\bof ).)*?\.(?:values|keys|entries)\(\)/g)?.length ?? 0;
    return calls > used;
  });
}

describe('lists that can only be read once', () => {
  it('spots one', () => {
    expect(handedOn('  meals: merged.meals.values(),')).toHaveLength(1);
    expect(handedOn('  meals: [...merged.meals.values()],')).toEqual([]);
    expect(handedOn('  for (const m of merged.meals.values()) add(m);')).toEqual([]);
    expect(handedOn('  a([...x.values()], y.values());')).toHaveLength(1);
  });

  it('are never handed on', () => {
    expect(files(SRC).flatMap((f) => handedOn(fs.readFileSync(f, 'utf8')).map((line) => `${path.relative(SRC, f)}: ${line.trim()}`))).toEqual([]);
  });
});
