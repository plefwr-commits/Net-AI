// The store listing (STORE.md) fits Apple's limits and follows the app's own
// copy rules in both languages.

import fs from 'node:fs';
import path from 'node:path';

import { findBannedAiPhrase } from '@core/aiText.ts';

import { BANNER, PICTURES } from '../../scripts/store/captions.ts';

const md = fs.readFileSync(path.join(process.cwd(), 'STORE.md'), 'utf8');
const [, english = '', spanish = ''] = md.split(/^## (?:English \(U\.S\.\)|Español \(México\))$/m);
const spanishListing = spanish.split(/^## /m)[0];

/** The text under a bold label, up to the next label or section. */
function field(section: string, label: string): string {
  const start = section.indexOf(`**${label}**`);
  if (start < 0) throw new Error(`No ${label}`);
  const body = section.slice(section.indexOf('\n', start) + 1);
  const end = body.search(/\n\*\*|\n## /);
  return (end < 0 ? body : body.slice(0, end)).trim().replace(/\n(?!\n|- |[A-ZÁÉÍÓÚÑ¿ ]{4,}\n)/g, ' ');
}

const LISTINGS = [
  { lang: 'en', section: english, name: 'App name', subtitle: 'Subtitle', short: 'Short description', promo: 'Promotional text', keywords: 'Keywords', description: 'Description' },
  { lang: 'es', section: spanishListing, name: 'Nombre de la app', subtitle: 'Subtítulo', short: 'Descripción breve', promo: 'Texto promocional', keywords: 'Palabras clave', description: 'Descripción' },
] as const;

const EMOJI = /\p{Extended_Pictographic}/u;
const EM_DASH = String.fromCodePoint(0x2014);
const words = (s: string) => s.toLowerCase().split(/[^a-záéíóúñü0-9]+/).filter(Boolean);

describe.each(LISTINGS)('store listing ($lang)', (l) => {
  const name = field(l.section, l.name);
  const subtitle = field(l.section, l.subtitle);
  const keywords = field(l.section, l.keywords);
  const description = field(l.section, l.description);
  const short = field(l.section, l.short);
  const all = [name, subtitle, short, field(l.section, l.promo), keywords, description];

  it("fits Apple's limits, and Google's for its short description", () => {
    expect(short.length).toBeLessThanOrEqual(80);
    expect(name.length).toBeLessThanOrEqual(30);
    expect(subtitle.length).toBeLessThanOrEqual(30);
    expect(field(l.section, l.promo).length).toBeLessThanOrEqual(170);
    expect(Buffer.byteLength(keywords, 'utf8')).toBeLessThanOrEqual(100);
    expect(description.length).toBeLessThanOrEqual(4000);
    expect(description.length).toBeGreaterThan(1000);
  });

  it("keywords don't waste space on spaces or words already in the name and subtitle", () => {
    expect(keywords).not.toMatch(/\s/);
    const taken = new Set(words(`${name} ${subtitle}`));
    expect(keywords.split(',').filter((k) => taken.has(k))).toEqual([]);
    expect(new Set(keywords.split(',')).size).toBe(keywords.split(',').length);
  });

  it('follows the copy rules: no guilt words, no eating less, no emoji or em dashes', () => {
    for (const text of all) {
      expect(findBannedAiPhrase(text)).toBeNull();
      expect(text.includes(EM_DASH) || EMOJI.test(text)).toBe(false);
      expect(text).not.toMatch(/\b(left|remaining|budgets?|goals?|ate less|eating less|eat less)\b/i);
      expect(text).not.toMatch(/(?:^|[^a-záéíóúñü])(te quedan?|quedan|restantes?|presupuestos?|metas?|comer menos|come menos|comiste menos|sin culpas?)(?![a-záéíóúñü])/i);
    }
  });

  it('speaks to women first, welcomes everyone, and never promises more than ideas', () => {
    // Women's needs come before the photo log, the coach and everything else.
    const at = (pattern: RegExp) => description.search(pattern);
    expect(at(/your cycle|tu ciclo/i)).toBeGreaterThan(0);
    expect(at(/your cycle|tu ciclo/i)).toBeLessThan(at(/COACH/));
    expect(description).toMatch(/perimenopaus/i);
    expect(description).toMatch(/Everyone is welcome|cabe todo el mundo/);
    expect(description).toMatch(/not for birth control|no sirven como método anticonceptivo/);
    for (const text of all) {
      expect(text).not.toMatch(/\b(for women only|solo para mujeres|ladies|cures?|treats?|heals?|detox|skinny|slim|cura|adelgaza\w*)\b/i);
      // The app's warm words: no missions, no score to beat.
      expect(text).not.toMatch(/\b(quests?|xp|crush|smash|hit your|misiones)\b/i);
    }
  });

  it('says what Plus costs, that it renews, and links the terms and privacy', () => {
    expect(description).toContain('$9.99');
    expect(description).toContain('$4.99');
    expect(description).toMatch(/renews automatically|se renueva solo/);
    expect(description).toContain('https://plefwr-commits.github.io/Net-AI/terms/');
    expect(description).toContain('https://plefwr-commits.github.io/Net-AI/privacy/');
  });
});

describe('store pictures', () => {
  const headline = (text: string) => text.split('/').join(' ');
  const words = [...PICTURES.flatMap((p) => [...p.en, ...p.es]), BANNER.en, BANNER.es].map(headline);

  it('carry the headlines STORE.md lists, in that order', () => {
    const rows = [...md.matchAll(/^\| \d \| [^|]+ \| ([^|]+) \| ([^|]+) \|$/gm)].map((m) => [m[1], m[2]]);
    expect(PICTURES.map((p) => [headline(p.en[0]), headline(p.es[0])])).toEqual(rows);
  });

  it('are all there, in both languages and every size', () => {
    for (const lang of ['en', 'es']) {
      for (const store of ['iphone-large', 'iphone-medium', 'google-play']) {
        const made = fs.readdirSync(path.join(process.cwd(), 'store/pictures', lang, store)).filter((f) => /^\d/.test(f));
        expect(made.sort()).toEqual(PICTURES.map((p, i) => `${i + 1}-${p.key}.jpg`));
      }
      expect(fs.existsSync(path.join(process.cwd(), 'store/pictures', lang, 'google-play/feature-graphic.jpg'))).toBe(true);
    }
  });

  it("say nothing a store turns down, and follow the app's copy rules", () => {
    for (const text of words) {
      expect(findBannedAiPhrase(text)).toBeNull();
      expect(text.includes(EM_DASH) || EMOJI.test(text)).toBe(false);
      expect(text).not.toMatch(/[$€#%]|\b(free|best|cheap\w*|price|sale|gratis|mejor|precio|oferta)\b/i);
      expect(text).not.toMatch(/\b(left|remaining|budgets?|goals?|eat less|metas?|come menos|quedan)\b/i);
    }
  });
});
