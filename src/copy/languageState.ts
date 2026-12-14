// Stage 53: which language the app is speaking, as plain state with no phone
// APIs, so the copy (and the logic tests) can read it anywhere. language.ts
// fills it from the phone and the saved choice.

import { setContentLanguage } from '@core/contentLanguage.ts';

import { createStore } from '@/state/store.ts';

export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];
export type LanguageChoice = 'auto' | Language;
export const LANGUAGE_CHOICES: readonly LanguageChoice[] = ['auto', 'en', 'es'];

export interface LanguageState {
  loaded: boolean;
  choice: LanguageChoice;
  language: Language;
}

export const languageStore = createStore<LanguageState>({ loaded: false, choice: 'auto', language: 'en' });

// The built-in recipes, flips, picks, plants and workouts follow along.
languageStore.subscribe(() => setContentLanguage(languageStore.get().language));

/** The language the app is speaking right now. */
export function currentLanguage(): Language {
  return languageStore.get().language;
}

/** For speech (Talk to log, Chef mode reading steps aloud) and the AI. */
export function localeTag(language: Language = currentLanguage()): string {
  return language === 'es' ? 'es-US' : 'en-US';
}

/**
 * Every change of language after the saved choice has loaded, for things kept
 * outside React (reminders, widget, Siri). Loading itself isn't a change: what
 * was sent last time was already in the saved language.
 */
export function onLanguageChange(listener: (language: Language) => void): () => void {
  let last = languageStore.get();
  return languageStore.subscribe(() => {
    const next = languageStore.get();
    const changed = last.loaded && next.language !== last.language;
    last = next;
    if (changed) listener(next.language);
  });
}

/** For tests: speak this language now. */
export function speakForTests(language: Language): void {
  languageStore.set({ loaded: true, choice: language, language });
}
