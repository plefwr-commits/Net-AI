import fs from 'node:fs';
import path from 'node:path';

import { findBannedAiPhrase } from '@core/aiText.ts';
import { setContentLanguage } from '@core/contentLanguage.ts';
import { RECIPES } from '@core/recipes.ts';

import { copy } from '@/copy/en-US.ts';
import { WELCOME_FEELINGS } from '@/screens/setup/welcomeFeelings.ts';

import { renderSite, SITE_FILES, SITE_PATHS } from '../../scripts/site/page.ts';
import { SITE_LANGUAGES, SITE_WORDS } from '../../scripts/site/words.ts';

const OPTIONS = { base: '/Net-AI', origin: 'https://example.com' };
const pages = Object.fromEntries(SITE_LANGUAGES.map((lang) => [lang, renderSite(lang, OPTIONS)])) as Record<(typeof SITE_LANGUAGES)[number], string>;
const visible = (html: string) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/, '')
    .replace(/ alt="([^"]*)"/g, '> $1 <i')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ');

describe("The website's home page", () => {
  it.each(SITE_LANGUAGES)('opens the app at its usual address, and links the other language, privacy and terms (%s)', (lang) => {
    const html = pages[lang];
    // The people testing keep the link they have: the app doesn't move.
    expect(html.match(/<a class="open" href="\/Net-AI\/">/g)).toHaveLength(2);
    expect(html).toContain(`href="/Net-AI/${SITE_PATHS[lang === 'en' ? 'es' : 'en']}/"`);
    expect(html).toContain('href="/Net-AI/privacy/"');
    expect(html).toContain('href="/Net-AI/terms/"');
  });

  it('never takes a path the app uses', () => {
    const routes = fs.readdirSync(path.join(process.cwd(), 'src/app'), { recursive: true }).map((f) => String(f).replace(/\(tabs\)\//, '').replace(/\.tsx?$/, ''));
    for (const page of Object.values(SITE_PATHS)) expect(routes).not.toContain(page.split('/')[0]);
  });

  it.each(SITE_LANGUAGES)('asks nothing of any other site and runs no scripts (%s)', (lang) => {
    expect(pages[lang]).not.toMatch(/<script|<iframe|googleapis/);
    // The only full addresses are for the card a shared link shows.
    expect(pages[lang].replace(/<(?:link rel="(?:canonical|alternate)"|meta property)[^>]*>/g, '')).not.toMatch(/https?:/);
  });

  it('has every picture and font it asks for', () => {
    const made = new Set(SITE_FILES.map((f) => `/Net-AI/${f.to}`));
    for (const { from } of SITE_FILES) expect([from, fs.existsSync(path.join(process.cwd(), from))]).toEqual([from, true]);
    for (const html of Object.values(pages)) {
      const asked = [...html.matchAll(/(\/Net-AI\/[^\s"()]*\.(?:webp|jpg|png|ttf))/g)].map((m) => m[1]);
      expect(asked.length).toBeGreaterThan(10);
      expect(asked.filter((url) => !made.has(url))).toEqual([]);
    }
  });

  it.each(SITE_LANGUAGES)("lets people try the app's own check-in, with its own answers and dishes (%s)", (lang) => {
    const text = visible(pages[lang]);
    expect(pages[lang].match(/type="radio"/g)).toHaveLength(WELCOME_FEELINGS.length);
    setContentLanguage(lang);
    for (const { dishes } of WELCOME_FEELINGS) for (const key of dishes) expect(text).toContain(RECIPES.find((r) => r.key === key)!.name);
    setContentLanguage('en');
    if (lang === 'en') for (const { need } of WELCOME_FEELINGS) expect(text).toContain(copy.feelGood.answers[need].line);
  });

  it.each(SITE_LANGUAGES)('follows the copy rules, and promises ideas and never a cure (%s)', (lang) => {
    const text = visible(pages[lang]);
    expect(findBannedAiPhrase(text)).toBeNull();
    expect(text).not.toContain(String.fromCodePoint(0x2014));
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(text).not.toMatch(/\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|lovely|best|quests?|xp)\b|#1/i);
    expect(text).not.toMatch(/(?:^|[^a-záéíóúñü])(te quedan?|quedan|restantes?|presupuestos?|metas?|comer menos|come menos|sin culpas?|gratis)(?![a-záéíóúñü])/i);
    expect(text).not.toMatch(/\b(for women only|solo para mujeres|cures?|treats?|heals?|detox|skinny|slim|cura|adelgaza\w*|free|lose weight)\b|\$\d/i);
    expect(text).not.toMatch(/App Store|Google Play|TestFlight/);
    expect(text).toMatch(/not medical advice.*not for birth control.*18 and older|no consejo médico.*anticonceptivo.*18 años/);
    expect(text).toMatch(/Everyone is welcome|cabe todo el mundo/);
  });

  it('has one headline, a description of every picture, and stays still when asked', () => {
    for (const lang of SITE_LANGUAGES) {
      const html = pages[lang];
      expect(html).toContain(`<html lang="${SITE_WORDS[lang].locale}">`);
      expect(html.match(/<h1/g)).toHaveLength(1);
      for (const picture of Object.values(SITE_WORDS[lang].pictures)) expect(html).toContain(picture);
      expect(html).toContain('prefers-reduced-motion');
    }
  });
});
