// Stage 53: which language the app speaks. "Automatic" follows the phone's
// language (Spanish when the phone is in Spanish, English otherwise); English
// or Español can be picked in Settings. The choice belongs to this phone, not
// the account, like Reduce Motion: it stays through sign out.
//
// The root layout waits for loadLanguage() before drawing anything, so the
// first screen is already in the right language, and redraws everything when
// the language changes.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import { useStore } from '@/state/store.ts';

import { type Language, type LanguageChoice, type LanguageState, LANGUAGE_CHOICES, languageStore } from './languageState.ts';

export {
  currentLanguage,
  LANGUAGE_CHOICES,
  LANGUAGES,
  type Language,
  type LanguageChoice,
  type LanguageState,
  languageStore,
  localeTag,
  onLanguageChange,
} from './languageState.ts';

const KEY = 'net-ai/language/v1';

/** The phone's own language, as one the app speaks. */
export function phoneLanguage(): Language {
  try {
    const code = getLocales()[0]?.languageCode?.toLowerCase();
    return code === 'es' ? 'es' : 'en';
  } catch {
    return 'en';
  }
}

// Before the saved choice is read, follow the phone.
if (!languageStore.get().loaded) languageStore.set({ ...languageStore.get(), language: phoneLanguage() });

const resolve = (choice: LanguageChoice): Language => (choice === 'auto' ? phoneLanguage() : choice);
const isChoice = (value: unknown): value is LanguageChoice => (LANGUAGE_CHOICES as readonly unknown[]).includes(value);

let loading: Promise<void> | null = null;

/** Reads the saved choice. Safe to call more than once. */
export function loadLanguage(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      let choice: LanguageChoice = 'auto';
      try {
        const saved = await AsyncStorage.getItem(KEY);
        if (isChoice(saved)) choice = saved;
      } catch {
        // Unreadable: follow the phone.
      }
      languageStore.set({ loaded: true, choice, language: resolve(choice) });
    })();
  }
  return loading;
}

let lastSwitch: { language: Language; at: number } | null = null;

/** The language just switched to, for a few seconds after (Settings says so once it redraws). */
export function recentLanguageSwitch(now: number = Date.now()): Language | null {
  return lastSwitch && now - lastSwitch.at < SWITCH_NOTE_MS ? lastSwitch.language : null;
}

const SWITCH_NOTE_MS = 15_000;

/** Picks a language (or Automatic) and keeps it on this phone. */
export async function setLanguageChoice(choice: LanguageChoice): Promise<void> {
  const language = resolve(choice);
  if (language !== languageStore.get().language) lastSwitch = { language, at: Date.now() };
  languageStore.set({ loaded: true, choice, language });
  try {
    if (choice === 'auto') await AsyncStorage.removeItem(KEY);
    else await AsyncStorage.setItem(KEY, choice);
  } catch {
    // Kept for this session at least.
  }
}

/** When the phone's language changes while Automatic is on (Android keeps the app running). */
export function recheckPhoneLanguage(): void {
  const state = languageStore.get();
  if (state.choice !== 'auto') return;
  const language = phoneLanguage();
  if (language !== state.language) languageStore.set({ ...state, language });
}

export function useLanguage(): LanguageState {
  return useStore(languageStore);
}

/** For tests. */
export function resetLanguageForTests(choice: LanguageChoice = 'auto'): void {
  loading = null;
  lastSwitch = null;
  languageStore.set({ loaded: true, choice, language: resolve(choice) });
}
