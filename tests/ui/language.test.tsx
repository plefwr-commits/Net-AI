// Stage 53: picking a language in Settings. The whole screen speaks it at
// once (the app redraws every screen under a new key, as the root layout
// does), a short note cheers the switch, the choice is saved, and Automatic
// goes back to the phone's language.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { resetLanguageForTests, useLanguage } from '@/copy/language.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { coachNudgesStore, nextNudgeStore } from '@/reminders/coachNudgePrefs.ts';
import { resetSlotPrefs } from '@/reminders/slotPrefs.ts';
import { PreferencesScreen } from '@/screens/settings/PreferencesScreen.tsx';

import { profile } from './fixtures.ts';
import { allText } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const client = { functions: { invoke: jest.fn() }, auth: { signOut: jest.fn(async () => ({ error: null })) } };
  return { getSupabase: () => client };
});
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(async () => {}), restore: jest.fn() }) }));
jest.mock('@/reminders/index.ts', () => ({
  expoNotifier: { permission: jest.fn(async () => 'granted') },
  turnOnReminders: jest.fn(async () => 'on'),
  resyncReminders: jest.fn(async () => 0),
  setCoachNudges: jest.fn(async () => {}),
  openPhoneSettings: jest.fn(),
}));

const text = () => allText(screen.toJSON()).join(' | ');

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Like the root layout: a new language draws the screen again. */
function App() {
  const language = useLanguage();
  return <PreferencesScreen key={language.language} />;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  resetLanguageForTests('auto');
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false, email: 'sam@example.com' });
  bootStore.set({ ready: true, hasProfile: true });
  await cacheProfile(profile);
  resetSlotPrefs();
  coachNudgesStore.set({ userId: 'user-1', on: true });
  nextNudgeStore.set(null);
});

afterAll(() => resetLanguageForTests('auto'));

describe('Language in Settings', () => {
  it('starts on Automatic, in the phone language', async () => {
    await render(<App />);
    await flush();
    expect(screen.getByTestId('settings-language-auto').props.accessibilityState).toMatchObject({ selected: true });
    expect(text()).toContain('Language');
    expect(text()).toContain('Automatic follows your phone.');
  });

  it('switches the whole screen to Spanish, cheers it, and saves it', async () => {
    await render(<App />);
    await flush();
    await fireEvent.press(screen.getByTestId('settings-language-es'));
    await flush();
    const now = text();
    expect(now).toContain('Idioma');
    expect(now).toContain('Unidades');
    expect(screen.getByTestId('settings-language-switched')).toHaveTextContent('¡Listo! Net AI ahora habla español.');
    expect(now).not.toMatch(/\b(Language|Units|Preferences|Sign out|Delete account)\b/);
    expect(screen.getByTestId('settings-language-es').props.accessibilityState).toMatchObject({ selected: true });
    expect(await AsyncStorage.getItem('net-ai/language/v1')).toBe('es');
    expect(track).toHaveBeenCalledWith('language_set', { choice: 'es', language: 'es' });
  });

  it('Automatic goes back to the phone language and forgets the choice', async () => {
    await render(<App />);
    await flush();
    await fireEvent.press(screen.getByTestId('settings-language-es'));
    await flush();
    await fireEvent.press(screen.getByTestId('settings-language-auto'));
    await flush();
    expect(text()).toContain('Language');
    expect(text()).toContain('Net AI speaks English now.');
    expect(await AsyncStorage.getItem('net-ai/language/v1')).toBeNull();
  });
});
