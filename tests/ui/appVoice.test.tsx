// The app's two voices: everyone starts warm, men get the sporty words once
// their profile is known, and anyone's own pick in Settings wins and stays.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearCoach, coachStore, loadCoach, setCoachVibe, startVibe } from '@/coach/coachChat.ts';
import { speakForTests } from '@/copy/languageState.ts';
import { copy } from '@/copy/en-US.ts';
import { clearVoice, followVoice, pickVoice, resetVoiceForTests, voiceFor } from '@/copy/voice.ts';
import { currentVoice, onVoiceChange, voiceStore } from '@/copy/voiceState.ts';
import { followProfile } from '@/profile/followProfile.ts';
import { VoicePicker } from '@/screens/settings/VoicePicker.tsx';
import { resetAppLookForTests } from '@/theme/appLook.ts';
import { wornLook } from '@/theme/tokens.ts';

import { allText } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(async () => {}), restore: jest.fn() }) }));

const KEY = 'net-ai/voice/v1';
const COACH_KEY = 'net-ai/coach/v1/sam';
const kept = async () => JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as unknown;
const GAME = /\b(XP|quests?|Power Ups?|missions?|hype|crush\w*)\b/i;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  resetVoiceForTests();
  resetAppLookForTests();
});
afterEach(() => speakForTests('en'));
afterAll(() => {
  resetVoiceForTests();
  resetAppLookForTests();
});

describe('which voice is on', () => {
  it('starts everyone warm', () => {
    expect(voiceStore.get()).toEqual({ loaded: true, voice: 'warm', from: 'start' });
  });

  it('gives men the sporty words, and everyone else the warm ones', () => {
    expect(voiceFor('male')).toBe('sporty');
    expect(voiceFor('female')).toBe('warm');
    expect(voiceFor('prefer_not_to_say')).toBe('warm');
  });

  it('follows the profile once, together with the look, and keeps that on the phone', async () => {
    await followProfile('male');
    expect([currentVoice(), wornLook()]).toEqual(['sporty', 'marble']);
    expect(await kept()).toEqual({ voice: 'sporty', from: 'profile' });
    await followProfile('female');
    expect([currentVoice(), wornLook()]).toEqual(['sporty', 'marble']);
  });

  it("never changes someone's own pick, and lets the look and the voice differ", async () => {
    await pickVoice('warm');
    await followProfile('male');
    expect([currentVoice(), wornLook()]).toEqual(['warm', 'marble']);
    expect(await kept()).toEqual({ voice: 'warm', from: 'picked' });
  });

  it('keeps a pick through sign out, forgets one that came from a profile, and forgets both with the account', async () => {
    await pickVoice('sporty');
    await clearVoice({ erase: false });
    expect(currentVoice()).toBe('sporty');
    await clearVoice({ erase: true });
    expect(currentVoice()).toBe('warm');
    expect(await kept()).toBeNull();
    await followVoice('male');
    await clearVoice({ erase: false });
    expect(voiceStore.get()).toEqual({ loaded: true, voice: 'warm', from: 'start' });
    expect(await kept()).toBeNull();
  });

  it('reads the voice from last time, and shrugs off a broken one', async () => {
    const start = async (saved: string) => {
      let state: unknown;
      await jest.isolateModulesAsync(async () => {
        const storage = require('@react-native-async-storage/async-storage') as typeof AsyncStorage;
        await storage.setItem(KEY, saved);
        const fresh = require('@/copy/voice.ts') as typeof import('@/copy/voice.ts');
        const store = (require('@/copy/voiceState.ts') as typeof import('@/copy/voiceState.ts')).voiceStore;
        expect(store.get().loaded).toBe(false);
        await fresh.loadVoice();
        state = store.get();
      });
      return state;
    };
    expect(await start('{"voice":"sporty","from":"picked"}')).toEqual({ loaded: true, voice: 'sporty', from: 'picked' });
    expect(await start('{"voice":"warm","from":"profile"}')).toEqual({ loaded: true, voice: 'warm', from: 'profile' });
    expect(await start('{"voice":"pirate"}')).toEqual({ loaded: true, voice: 'warm', from: 'start' });
    expect(await start('{nope')).toEqual({ loaded: true, voice: 'warm', from: 'start' });
  });
});

describe('what follows the voice', () => {
  it('says the same thing in its own words, in both languages', async () => {
    const button = () => copy.rewards.gift.go.workout;
    expect(button()).toBe('Log some movement');
    speakForTests('es');
    expect(button()).toBe('Registrar movimiento');
    await pickVoice('sporty');
    expect(button()).toBe('Empezar un Power Up');
    speakForTests('en');
    expect(button()).toBe('Start a Power Up');
  });

  it('keeps the words that are the same in both, like the safety and privacy ones', async () => {
    const same = () => [copy.legal, copy.report, copy.calm].map((part) => JSON.stringify(part));
    const warm = same();
    await pickVoice('sporty');
    expect(same()).toEqual(warm);
  });

  it('tells the phone notes to be said again, only on a real change', async () => {
    const heard: string[] = [];
    const stop = onVoiceChange((voice) => heard.push(voice));
    await followVoice('female');
    expect(heard).toEqual([]);
    await pickVoice('sporty');
    await pickVoice('sporty');
    await pickVoice('warm');
    expect(heard).toEqual(['sporty', 'warm']);
    stop();
  });
});

describe('how the coach starts', () => {
  beforeEach(async () => {
    await clearCoach(null, { erase: false });
    sessionStore.set({ status: 'ready', userId: 'sam', isGuest: true });
  });
  afterEach(async () => {
    await clearCoach(null, { erase: false });
    sessionStore.set({ status: 'none', userId: null, isGuest: false });
  });

  it('is calm in the warm voice and hype in the sporty one', async () => {
    expect(startVibe()).toBe('chill');
    await loadCoach('2027-01-14');
    expect(coachStore.get().vibe).toBe('chill');
    await act(async () => pickVoice('sporty'));
    expect(coachStore.get().vibe).toBe('hype');
  });

  it("keeps the mode someone picked, whatever the app's voice", async () => {
    await loadCoach('2027-01-14');
    setCoachVibe('science');
    await act(async () => pickVoice('sporty'));
    expect(coachStore.get()).toMatchObject({ vibe: 'science', vibePicked: true });
  });

  it('starts calm for someone who never chose hype, and keeps what an older version saved if they chose', async () => {
    await AsyncStorage.setItem(COACH_KEY, JSON.stringify({ date: '2027-01-13', messages: [], vibe: 'hype', quizBest: 3 }));
    await loadCoach('2027-01-14');
    expect(coachStore.get()).toMatchObject({ vibe: 'chill', vibePicked: false, quizBest: 3 });
    await clearCoach(null, { erase: false });
    await AsyncStorage.setItem(COACH_KEY, JSON.stringify({ date: '2027-01-13', messages: [], vibe: 'science' }));
    await loadCoach('2027-01-14');
    expect(coachStore.get()).toMatchObject({ vibe: 'science', vibePicked: true });
  });
});

describe('picking a voice in Settings', () => {
  it('shows a line from each, changes at once, and tells no one', async () => {
    await render(<VoicePicker />);
    const text = allText(screen.toJSON()).join(' | ');
    expect(text).toContain('You ate well today.');
    expect(text).toContain('Protein hit. Strong day.');
    expect(screen.getByTestId('app-voice-warm').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('app-voice-hint')).toHaveTextContent('Calm and kind, with small wins and points.');
    await fireEvent.press(screen.getByTestId('app-voice-sporty'));
    expect(screen.getByTestId('app-voice-sporty').props.accessibilityState).toMatchObject({ selected: true });
    expect(await kept()).toEqual({ voice: 'sporty', from: 'picked' });
    expect(copy.rewards.gift.go.workout).toMatch(GAME);
    expect(track).not.toHaveBeenCalled();
  });
});
