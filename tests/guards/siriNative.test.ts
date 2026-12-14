// Stage 52: the Swift side of Siri and the Apple Watch, checked from here
// because it can't be compiled on every machine. Its text follows the app's
// copy rules, the phrases Settings shows are the ones Siri knows, and every
// request it sends is one the app can carry out.

import fs from 'node:fs';
import path from 'node:path';

import { findBannedAiPhrase } from '@core/aiText.ts';

import { copy } from '@/copy/en-US.ts';
import { spanishCopy } from '@/copy/es/es-US.ts';

const ROOT = process.cwd();
const DIRS = ['native', 'targets'];

function swiftFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return swiftFiles(full);
    return entry.name.endsWith('.swift') ? [full] : [];
  });
}

const files = DIRS.flatMap((d) => swiftFiles(path.join(ROOT, d)));
const read = (file: string) => fs.readFileSync(file, 'utf8');

/** Every string literal outside comments. */
function literals(source: string): string[] {
  return source
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .flatMap((line) => [...line.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]));
}

const strings = files.flatMap((f) => literals(read(f)));
const shortcuts = read(path.join(ROOT, 'native/AppShortcuts.swift'));
/** The screens a request may open (src/siri/intents.ts, read as text: it needs React Native). */
const OPEN_TARGETS = [...(read(path.join(ROOT, 'src/siri/intents.ts')).match(/OPEN_ROUTES = \{([^}]*)\}/)?.[1] ?? '').matchAll(/(\w+):/g)].map((m) => m[1]);
const EMOJI = /\p{Extended_Pictographic}/u;
const EM_DASH = String.fromCodePoint(0x2014);

describe('Siri and Apple Watch, the Swift side', () => {
  it('has files and text to check', () => {
    expect(files.length).toBeGreaterThanOrEqual(12);
    expect(strings.length).toBeGreaterThan(40);
  });

  it('follows the copy rules', () => {
    expect(strings.filter((s) => /\b(left|remaining|budgets?|goals?)\b/i.test(s))).toEqual([]);
    expect(strings.filter((s) => /\b(ate less|eating less|under again|well done staying under|skipp?ed)\b/i.test(s))).toEqual([]);
    expect(strings.filter((s) => findBannedAiPhrase(s))).toEqual([]);
    expect(strings.filter((s) => /\b(fibre|colour|flavour|favourite|yoghurt)\b/i.test(s))).toEqual([]);
  });

  it('has no em dashes or emoji anywhere', () => {
    for (const file of files) {
      const source = read(file);
      expect({ file, emDash: source.includes(EM_DASH), emoji: EMOJI.test(source) }).toEqual({ file, emDash: false, emoji: false });
    }
  });

  it('knows every phrase Settings shows', () => {
    for (const { phrase } of copy.siri.settings.phrases) {
      expect(phrase).toContain('Net AI');
      expect(shortcuts).toContain(`"${phrase.replace('Net AI', '\\(.applicationName)')}"`);
    }
  });

  it('names the app in every phrase, with at most 10 shortcuts', () => {
    const phrases = [...shortcuts.matchAll(/^\s+"(.*)",$/gm)].map((m) => m[1]);
    expect(phrases.length).toBeGreaterThan(10);
    expect(phrases.filter((p) => !p.includes('\\(.applicationName)'))).toEqual([]);
    const count = (shortcuts.match(/AppShortcut\(/g) ?? []).length;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(10);
  });

  it('only asks for what the app can carry out', () => {
    const swift = files.map(read).join('\n');
    const names = new Set([...swift.matchAll(/name: "(\w+)"/g)].map((m) => m[1]));
    const kinds = new Set([...swift.matchAll(/kind: "(\w+)"/g)].map((m) => m[1]));
    const screens = [...swift.matchAll(/openScreen\("(\w+)"\)/g)].map((m) => m[1]);
    expect([...names].sort()).toEqual(['addWater', 'logUsual', 'open']);
    expect([...kinds].sort()).toEqual(['addWater', 'logUsual']);
    expect(screens.length).toBeGreaterThan(0);
    expect(OPEN_TARGETS).toContain('say');
    for (const screen of screens) expect(OPEN_TARGETS).toContain(screen);
  });

  it('reads the summary the phone writes, under the same keys', () => {
    expect(read(path.join(ROOT, 'native/SiriDay.swift'))).toContain('"net-ai.today.v1"');
    const watch = read(path.join(ROOT, 'targets/watch/WatchSummary.swift'));
    for (const key of ['ring', 'streak', 'water', 'usuals', 'applied', 'words', 'until']) expect(watch).toContain(key);
  });

  it('has every Siri phrase, and every name and answer, in Spanish (Stage 53)', () => {
    const english = [...shortcuts.matchAll(/^\s+"(.*)",$/gm)].map((m) => m[1].replace('\\(.applicationName)', '${applicationName}').replace('\\(\\.$usual)', '${usual}'));
    const spanish = JSON.parse(read(path.join(ROOT, 'languages/siri-es.json'))) as Record<string, string>;
    expect(Object.keys(spanish).sort()).toEqual([...english].sort());
    for (const [en, es] of Object.entries(spanish)) {
      expect([en, es.includes('${applicationName}')]).toEqual([en, true]);
      expect([en, en.includes('${usual}') === es.includes('${usual}')]).toEqual([en, true]);
    }
    // The phrases Settings shows in Spanish are ones Siri knows in Spanish.
    for (const { phrase } of spanishCopy.siri.settings.phrases) expect(Object.values(spanish)).toContain(phrase.replace('Net AI', '${applicationName}'));
    // Every name, description, short title and spoken line the Swift writes has its Spanish.
    const localizable = (JSON.parse(read(path.join(ROOT, 'languages/es.json'))) as { ios: { 'Localizable.strings': Record<string, string> } }).ios['Localizable.strings'];
    const swift = files.filter((f) => f.includes(`${path.sep}native${path.sep}`)).map(read).join('\n');
    const shown = [
      ...[...swift.matchAll(/(?:title|shortTitle|requestValueDialog): (?:LocalizedStringResource = )?"([^"\\]+)"/g)].map((m) => m[1]),
      ...[...swift.matchAll(/IntentDescription\("([^"]+)"\)/g)].map((m) => m[1]),
      ...[...swift.matchAll(/TypeDisplayRepresentation = "([^"]+)"/g)].map((m) => m[1]),
      ...[...swift.matchAll(/String\(localized: "([^"]+)"\)/g)].map((m) => m[1]),
    ];
    expect(shown.length).toBeGreaterThan(20);
    for (const key of shown) expect([key, key in localizable]).toEqual([key, true]);
    expect(localizable['Logging %@.']).toBe('Registrando %@.');
    for (const text of Object.values(localizable)) {
      expect(text).not.toMatch(/\b(te quedan?|quedan|restantes?|presupuestos?|metas?)\b/i);
      expect(text.includes(EM_DASH) || EMOJI.test(text)).toBe(false);
    }
  });
});
