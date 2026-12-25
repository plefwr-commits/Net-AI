// Stage 53: the Spanish copy. It has everything the English has (same keys,
// same list lengths, functions that take the same arguments), follows the same
// rules in Spanish, and nothing in it is English left untranslated.

import fs from 'node:fs';
import path from 'node:path';

import { findBannedAiPhrase } from '@core/aiText.ts';
import { englishCopy, tidySentence } from '@/copy/en-US.ts';
import { spanishCopy } from '@/copy/es/es-US.ts';

const SAMPLE_ARGS = [0, 1, 38, 120, 1420, 2500];
const EMOJI = /\p{Extended_Pictographic}/u;
const EM_DASH = String.fromCodePoint(0x2014);

function collect(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (typeof value === 'function') for (const n of SAMPLE_ARGS) collect(tidySentence(String((value as (n: number) => unknown)(n))), out);
  else if (Array.isArray(value)) value.forEach((v) => collect(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collect(v, out));
  return out;
}

/** Every place the two differ in shape, as readable paths. */
function shapeProblems(en: unknown, es: unknown, at = 'copy'): string[] {
  if (typeof en === 'function') {
    if (typeof es !== 'function') return [`${at}: should be a function`];
    return (es as (...a: unknown[]) => unknown).length === (en as (...a: unknown[]) => unknown).length ? [] : [`${at}: takes ${(es as () => void).length} arguments, English takes ${(en as () => void).length}`];
  }
  if (Array.isArray(en)) {
    if (!Array.isArray(es)) return [`${at}: should be a list`];
    if (es.length !== en.length) return [`${at}: ${es.length} items, English has ${en.length}`];
    return en.flatMap((v, i) => shapeProblems(v, es[i], `${at}[${i}]`));
  }
  if (en && typeof en === 'object') {
    if (!es || typeof es !== 'object') return [`${at}: missing`];
    const enKeys = Object.keys(en);
    const esKeys = Object.keys(es);
    return [
      ...enKeys.filter((k) => !(k in es)).map((k) => `${at}.${k}: missing in Spanish`),
      ...esKeys.filter((k) => !(k in en)).map((k) => `${at}.${k}: only in Spanish`),
      ...enKeys.filter((k) => k in es).flatMap((k) => shapeProblems((en as Record<string, unknown>)[k], (es as Record<string, unknown>)[k], `${at}.${k}`)),
    ];
  }
  if (typeof en !== typeof es) return [`${at}: should be a ${typeof en}`];
  return [];
}

const strings = collect(spanishCopy);
const sources = fs.readdirSync(path.join(process.cwd(), 'src/copy/es')).map((f) => fs.readFileSync(path.join(process.cwd(), 'src/copy/es', f), 'utf8'));

describe('Spanish copy', () => {
  it('has everything the English has, in the same shape', () => {
    expect(shapeProblems(englishCopy, spanishCopy)).toEqual([]);
    expect(strings.length).toBeGreaterThan(3000);
  });

  it('sends someone in crisis to a person who speaks Spanish', () => {
    // 988 answers in English unless they press 2, or text it AYUDA. HOME to 741741 is the English line.
    const crisis = strings.filter((s) => /\b988\b/.test(s) && s.length > 30);
    expect(crisis.length).toBeGreaterThanOrEqual(5);
    expect(crisis.filter((s) => !/oprime 2|El 2 es para español|AYUDA al 988/.test(s))).toEqual([]);
    expect(strings.filter((s) => /741741|\bHOME\b/.test(s))).toEqual([]);
    expect([spanishCopy.calm.supportTextNumber, spanishCopy.calm.supportTextWord]).toEqual(['988', 'AYUDA']);
  });

  it('never says what is left, a budget or a goal, in Spanish or English', () => {
    expect(strings.filter((s) => /(?:^|[^a-záéíóúñü])(te quedan?|quedan|restantes?|presupuestos?|metas?)(?![a-záéíóúñü])/i.test(s))).toEqual([]);
    expect(strings.filter((s) => /\b(left|remaining|budgets?|goals?)\b/.test(s))).toEqual([]);
  });

  it('never praises eating less or skipping', () => {
    expect(strings.filter((s) => /(?:^|[^a-záéíóúñü])(comer menos|comiste menos|come menos|saltaste|te saltaste|omitiste)(?![a-záéíóúñü])/i.test(s))).toEqual([]);
  });

  it('never says guilt-free, cheat or bad food', () => {
    expect(strings.filter((s) => findBannedAiPhrase(s))).toEqual([]);
  });

  it('uses Latin American words, not Spain-only ones', () => {
    expect(strings.filter((s) => /(?:^|[^a-záéíóúñü])(zumos?|patatas?|vosotros|vuestr[oa]s?|melocot[oó]n(es)?|jud[ií]as)(?![a-záéíóúñü])/i.test(s))).toEqual([]);
  });

  it('has no em dashes or emoji, anywhere in the files', () => {
    for (const source of sources) {
      expect(source.includes(EM_DASH)).toBe(false);
      expect(EMOJI.test(source)).toBe(false);
    }
    expect(strings.filter((s) => s.includes(EM_DASH) || EMOJI.test(s))).toEqual([]);
  });

  it('has no English sentence left untranslated', () => {
    const english = new Set(collect(englishCopy));
    const ENGLISH_WORDS = /\b(the|your|you|and|with|for|this|that|what|when|from|day|log|logged|today|more)\b/i;
    // Names that stay as they are in both languages.
    const SAME = /^(Net AI( Plus)?|Power Ups?|Plus|Chef mode|Coach|OK|Wrapped|Instacart|Walmart|Amazon Fresh|Target|Kroger|Apple Health|Health Connect)$/;
    const leftover = strings.filter((s) => english.has(s) && s.split(' ').length >= 3 && ENGLISH_WORDS.test(s) && !SAME.test(s));
    expect(leftover).toEqual([]);
  });

  it('keeps a clock at the end of a sentence to one period', () => {
    expect(tidySentence('cerca de las 2 p. m.. Buen ritmo.')).toBe('cerca de las 2 p. m. Buen ritmo.');
    expect(tidySentence('2 p. m., luego')).toBe('2 p. m., luego');
  });

  it('keeps the exact lines the app depends on, in Spanish', () => {
    expect(spanishCopy.protein.toGo(38)).toBe('Faltan 38g');
    expect(spanishCopy.settings.languages).toEqual({ auto: 'Automático', en: 'English', es: 'Español' });
    expect(spanishCopy.time.shortDate(1, 9)).toBe('9 ene');
    expect(spanishCopy.time.longDate(12, 9, 2026)).toBe('9 dic 2026');
  });
});
