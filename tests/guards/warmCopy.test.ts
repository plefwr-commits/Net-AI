// Women part 4: the warm voice. Its words lie over the app's own, so they have
// to fit them exactly, say something different, keep the same rules in both
// languages, and leave no game or sports talk behind anywhere.

import fs from 'node:fs';
import path from 'node:path';

import { findBannedAiPhrase } from '@core/aiText.ts';
import { copy, englishCopy, tidySentence } from '@/copy/en-US.ts';
import { spanishCopy } from '@/copy/es/es-US.ts';
import { languageStore } from '@/copy/languageState.ts';
import { voiceStore } from '@/copy/voiceState.ts';
import { warmCopy } from '@/copy/warm/en.ts';
import { warmCopyEs } from '@/copy/warm/es.ts';

type Fn = (...args: unknown[]) => unknown;
type Tree = Record<string, unknown>;

const isTree = (value: unknown): value is Tree => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Every string, list and function, by its path. */
function leaves(value: unknown, at = ''): [string, unknown][] {
  if (!isTree(value)) return [[at, value]];
  return Object.entries(value).flatMap(([key, child]) => leaves(child, at ? `${at}.${key}` : key));
}

/** What a function might be called with: counts, names, and the words the app passes as kinds. */
const ARGS: unknown[][] = [
  [0, 0, 0, 0, 0],
  [1, 1, 1, 1, 1],
  [2, 5, 1, 3, 2],
  [38, 120, 82, 'Salmon bowl', 40],
  [130, 120, 0, 'Salmon bowl', 40],
  ['Salmon bowl', 30, 12, 'x', 2],
  ['Sam', 2, 3],
  ['Monday', 38, true, false],
  ['Monday', 38, false, true],
  ['Sunday', 'logged'],
  ['Sunday', 'protein'],
  [null, 1],
  [2, 'Friday', 40],
  [30, 'easy'],
  [30, 'stretch'],
  [30, 'any'],
  [2, null],
  [2, 'Walmart'],
  ['chill', 'late', null],
  ['science', 'dinner', 'Sam'],
  ['chill', 'Salmon bowl', 38, 130, 120, true],
  ['science', 'Salmon bowl', 38, 60, 120, false],
  ['chill', 'Salmon bowl', 38, null, 120, false],
  [{ kind: 'loved', protein: 'salmon' }],
  [{ kind: 'kitchen', kitchen: 'mexican' }],
  [{ kind: 'protein', grams: 38 }],
  [{ kind: 'quick', minutes: 10 }],
  [{ kind: 'hearty', calories: 640 }],
];

/** Everything a value can say. A call it isn't made for (a word where it wants a number) says nothing. */
function said(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(said);
  if (isTree(value)) return Object.values(value).flatMap(said);
  if (typeof value !== 'function') return [];
  return ARGS.flatMap((args) => {
    try {
      const line = (value as Fn)(...args);
      return typeof line === 'string' ? [tidySentence(line)] : said(line);
    } catch {
      return [];
    }
  }).filter((line) => !/undefined|NaN|\[object|null/.test(line));
}

const at = (root: unknown, where: string): unknown => where.split('.').reduce<unknown>((value, key) => (isTree(value) ? value[key] : undefined), root);

const VOICES = [
  { language: 'en', words: warmCopy, frame: englishCopy, file: 'src/copy/warm/en.ts' },
  { language: 'es', words: warmCopyEs, frame: spanishCopy, file: 'src/copy/warm/es.ts' },
] as const;

const EMOJI = /\p{Extended_Pictographic}/u;
const EM_DASH = String.fromCodePoint(0x2014);
const LETTER = 'a-záéíóúñü';
const spanish = (words: string) => new RegExp(`(?:^|[^${LETTER}])(${words})(?![${LETTER}])`, 'i');

describe.each(VOICES)('the warm words in $language', ({ words, frame, file }) => {
  const own = leaves(words);
  const lines = said(words);

  it('only say things the app says, in the same shape', () => {
    const problems = own.flatMap(([where, value]) => {
      const base = at(frame, where);
      if (base === undefined) return [`${where}: the app has no such words`];
      if (Array.isArray(value)) return Array.isArray(base) && base.length === value.length ? [] : [`${where}: ${value.length} lines instead of ${(base as unknown[]).length}`];
      if (typeof value !== typeof base) return [`${where}: a ${typeof value} instead of a ${typeof base}`];
      if (typeof value === 'function' && value.length > (base as Fn).length) return [`${where}: takes ${value.length}, the app passes ${(base as Fn).length}`];
      return [];
    });
    expect(problems).toEqual([]);
    expect(own.length).toBeGreaterThan(300);
  });

  it("keep the app's rules", () => {
    const source = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
    expect(source.includes(EM_DASH)).toBe(false);
    expect(EMOJI.test(source)).toBe(false);
    expect(lines.length).toBeGreaterThan(400);
    expect(lines.filter((s) => findBannedAiPhrase(s))).toEqual([]);
    expect(lines.filter((s) => /\b(left|remaining|budgets?|goals?|ate less|eating less|under again|well done staying under|skipp?ed|for women|girls?|queen|babe|guilt|glow up|journey)\b/i.test(s))).toEqual([]);
    expect(lines.filter((s) => /\b(fibre|colour|flavour|favourite|yoghurt|programme|lovely)\b/i.test(s))).toEqual([]);
    expect(lines.filter((s) => / {2}|(?<!\.)\.\.(?!\.)|\s[.,!?]/.test(s))).toEqual([]);
  });

  it('talk like a person, not a cheerleader', () => {
    // One exclamation mark in about ten lines is plenty.
    const written = own.flatMap(([, value]) => (typeof value === 'string' ? [value] : []));
    expect(written.filter((s) => s.includes('!')).length / written.length).toBeLessThan(0.1);
  });
});

describe('the warm words in Spanish', () => {
  const lines = said(warmCopyEs);

  it('cover exactly what the English ones do', () => {
    const [en, es] = [leaves(warmCopy).map(([where]) => where), leaves(warmCopyEs).map(([where]) => where)];
    expect(en.filter((where) => !es.includes(where))).toEqual([]);
    expect(es.filter((where) => !en.includes(where))).toEqual([]);
  });

  it('only hold what is said differently, in one language or the other', () => {
    const same = (words: unknown, frame: unknown, where: string) => JSON.stringify(said(at(words, where))) === JSON.stringify(said(at(frame, where)));
    expect(leaves(warmCopy).flatMap(([where]) => (same(warmCopy, englishCopy, where) && same(warmCopyEs, spanishCopy, where) ? [where] : []))).toEqual([]);
  });

  it('follow the Spanish rules', () => {
    expect(lines.filter((s) => spanish('te quedan?|quedan|restantes?|presupuestos?|metas?|comer menos|comiste menos|come menos|saltaste|omitiste|sin culpa|trampa').test(s))).toEqual([]);
    expect(lines.filter((s) => spanish('zumos?|patatas?|vosotros|vuestr[oa]s?|melocot[oó]n(?:es)?|jud[ií]as|reina|chicas?|guapa').test(s))).toEqual([]);
  });

  it("never pick a gender for whoever's reading", () => {
    // "Estás lista", "te sientes orgullosa", "bienvenida": each needs to know.
    expect(lines.filter((s) => spanish('(?:estás|eres|sientes|sigues|quedas) (?:muy )?(?:list|cansad|orgullos|despiert|ocupad|llen|sol|segur)[oa]|bienvenid[oa]|orgullos[oa]|desvelad[oa]|amigas').test(s))).toEqual([]);
  });

  it('leave no English behind', () => {
    const english = new Set(said(warmCopy));
    expect(lines.filter((s) => english.has(s) && /\b(the|your|you|and|with|for|day|log|today|more)\b/i.test(s))).toEqual([]);
  });
});

// What the app really says in the warm voice, everything it has: the warm words
// where there are some, and the rest from underneath.
describe.each([
  ['en', /\b(XP|quests?|power[- ]?ups?|power order|missions?|hype[ds]?|fuel(?:ed|ing|s)?|crush(?:ed|ing)?|legend(?:ary)?|champions?|squad|beast|machine|protein hit|target hit|hit your|lock(?:ed)? (?:it )?in|let's go|halftime|recharge[ds]?|grind|warrior|level up your|unstoppable|on fire|MVP|run it back|refuel|train(?:ing)? hard|personal records?|PRs?|combo|you lifted)\b/i],
  ['es', /(?:^|[^a-záéíóúñü])(XP|misi(?:ón|ones)|power[- ]?ups?|pedido power|combustible|¡?vamos!|máquina|campe(?:ón|ones|ona)|leyenda|legendari[oa]|héroe|imparable|en llamas|(?:dale|vienes|sigue|seguir) con todo|a tope|récord(?: personal)?|potencia|poderos[oa]|recarg(?:a|ar|ado|ada)|levantaste|objetivo logrado|proteína lograda|desbloquead[oa]|MVP|carrera de|asegurad[oa])(?![a-záéíóúñü])/i],
] as const)('everything the app says in the warm voice, in %s', (language, SPORTY) => {
  const before = { voice: voiceStore.get(), language: languageStore.get() };
  beforeAll(() => {
    voiceStore.set({ ...before.voice, loaded: true, voice: 'warm' });
    languageStore.set({ ...before.language, language });
  });
  afterAll(() => {
    voiceStore.set(before.voice);
    languageStore.set(before.language);
  });

  // The phrases Siri listens for are built into the app; the settings name the
  // sporty voice in its own words; the terms are the terms.
  const LEFT_ALONE = /^(siri\.(phrases|settings\.phrases)|settings\.voice(s|Samples|Hints)|legal)(\.|$)/;

  it('has no game or sports talk', () => {
    const found = leaves(englishCopy).flatMap(([where]) => {
      if (LEFT_ALONE.test(where)) return [];
      const live = where.split('.').reduce<unknown>((value, key) => (value as Tree)[key], copy);
      const line = said(live).find((s) => SPORTY.test(s));
      return line === undefined ? [] : [`${where}: ${line}`];
    });
    expect(found).toEqual([]);
  });
});
