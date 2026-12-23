// Stage 53: the copy that follows the language. Screens keep reading
// `copy.x.y`; the read goes to the language in use at that moment.

import { liveCopy } from '@/copy/live.ts';
import { languageStore, localeTag, onLanguageChange, speakForTests } from '@/copy/languageState.ts';
import { copy, englishCopy } from '@/copy/en-US.ts';

const en = { hi: 'Hello', n: (x: number) => `${x} left over`, list: ['a', 'b'], deep: { only: 'English only', ok: 'Fine' } };
type Shape = typeof en;
const es = { hi: 'Hola', n: (x: number) => `${x} p. m..`, list: ['x', 'y'], deep: { ok: 'Bien' } } as unknown as Shape;

describe('live copy', () => {
  it('reads the language in use at each read, and falls back to English', () => {
    let lang: 'en' | 'es' = 'en';
    const c = liveCopy(en, () => (lang === 'es' ? [es] : []), (t) => t.replace('m..', 'm.'));
    const section = c.deep;
    const say = c.n;
    expect([c.hi, section.ok, say(2), c.list[0]]).toEqual(['Hello', 'Fine', '2 left over', 'a']);
    lang = 'es';
    // A section or function kept from before the switch follows it too.
    expect([c.hi, section.ok, say(2), c.list.map((x) => x)]).toEqual(['Hola', 'Bien', '2 p. m.', ['x', 'y']]);
    expect(section.only).toBe('English only');
  });

  it('keeps the same objects, so memoized screens and hooks stay stable', () => {
    const c = liveCopy(en, () => []);
    expect(c.deep).toBe(c.deep);
    expect(c.n).toBe(c.n);
    expect(Object.keys(c.deep)).toEqual(['only', 'ok']);
    expect(Reflect.set(c, 'hi', 'x')).toBe(false);
    expect(c.hi).toBe('Hello');
  });

  it('the app copy speaks Spanish when the app does', () => {
    try {
      speakForTests('es');
      expect(copy.settings.languageLabel).toBe('Idioma');
      expect(copy.time.shortDate(3, 4)).toBe('4 mar');
      expect(copy.weekdays[0]).toBe('Lunes');
      speakForTests('en');
      expect(copy.settings.languageLabel).toBe(englishCopy.settings.languageLabel);
      expect(copy.time.shortDate(3, 4)).toBe('Mar 4');
    } finally {
      speakForTests('en');
    }
  });
});

describe('language state', () => {
  it('tags speech and AI requests', () => {
    expect(localeTag('es')).toBe('es-US');
    expect(localeTag('en')).toBe('en-US');
  });

  it('tells listeners about a change only after the saved choice has loaded', () => {
    languageStore.set({ loaded: false, choice: 'auto', language: 'en' });
    const heard: string[] = [];
    const stop = onLanguageChange((l) => heard.push(l));
    languageStore.set({ loaded: true, choice: 'es', language: 'es' }); // loading the saved choice
    expect(heard).toEqual([]);
    languageStore.set({ loaded: true, choice: 'en', language: 'en' });
    languageStore.set({ loaded: true, choice: 'auto', language: 'en' }); // same language
    languageStore.set({ loaded: true, choice: 'es', language: 'es' });
    expect(heard).toEqual(['en', 'es']);
    stop();
    speakForTests('en');
  });
});
