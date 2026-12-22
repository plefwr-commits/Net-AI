import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { searchFoods } from '@/log/api.ts';
import { lastLogStore } from '@/meals/mealActions.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { SayScreen } from '@/screens/voice/SayScreen.tsx';
import type { SpeechCallbacks } from '@/voice/speechCore.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

const mockSpeech: { available: boolean; granted: boolean; cb: SpeechCallbacks | null; hints: readonly string[]; stopped: number; aborted: number } = {
  available: true,
  granted: true,
  cb: null,
  hints: [],
  stopped: 0,
  aborted: 0,
};

jest.mock('@/voice/speechEngine', () => ({
  speechEngine: {
    available: () => mockSpeech.available,
    askPermission: async () => mockSpeech.granted,
    listen: (cb: SpeechCallbacks, hints: readonly string[]) => {
      mockSpeech.cb = cb;
      mockSpeech.hints = hints;
      return () => {
        mockSpeech.cb = null;
      };
    },
    stop: () => {
      mockSpeech.stopped += 1;
    },
    abort: () => {
      mockSpeech.aborted += 1;
    },
  },
}));
jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn();
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/log/api.ts', () => ({ searchFoods: jest.fn(async () => []) }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const params = useLocalSearchParams as unknown as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
let outbox: Outbox;
const loggedMeals = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));

const eggs = { food_name: 'Scrambled eggs', portion: '2 large', calories: 182, protein_g: 12.2 };
const toast = { food_name: 'Whole wheat toast', portion: '1 slice', calories: 80, protein_g: 4 };
const latte = { food_name: 'Oat milk latte', portion: '12 fl oz', calories: 190, protein_g: 4 };
const shake = { food_name: 'Protein shake', portion: '1 bottle', calories: 160, protein_g: 30 };
const eggFood = {
  id: 1123,
  name: 'Egg, whole, cooked, scrambled',
  kcalPer100g: 149,
  proteinGPer100g: 10,
  portions: [
    { label: '1 large', grams: 61 },
    { label: '1 cup', grams: 220 },
    { label: '100 g', grams: 100 },
  ],
};

async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function wait(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  }
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await settle();
}

async function say(...pieces: string[]) {
  for (const p of pieces) {
    await act(async () => {
      mockSpeech.cb?.onText(p);
    });
  }
}

async function done() {
  await act(async () => {
    mockSpeech.cb?.onEnd();
  });
  await settle();
}

async function open(who: Profile = profile) {
  await cacheProfile(who);
  await render(<SayScreen />);
  await settle();
}

beforeEach(async () => {
  jest.clearAllMocks();
  Object.assign(mockSpeech, { available: true, granted: true, cb: null, hints: [], stopped: 0, aborted: 0 });
  params.mockReturnValue({});
  // Monday 2026-12-07, noon in Chicago.
  jest.useFakeTimers({
    now: new Date('2026-12-07T18:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'],
  });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  lastLogStore.set(null);
  invoke.mockResolvedValue({ data: { status: 'ok', items: [eggs, toast, latte] }, error: null });
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [meal({ foodName: 'Greek yogurt', proteinGPerServing: 60, proteinGAtLog: 60, loggedAt: '2026-12-07T15:00:00.000Z' })],
    },
    status: 'ready',
    loads: 1,
  });
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('Talk to log (Stage 34)', () => {
  it('listens, lights up each food as it is heard, and logs every food at once', async () => {
    await open();
    expect(text()).toContain('Just say it');
    expect(text()).toContain('Tap and say what you ate');
    expect(text()).toContain('Try "two eggs, toast and a latte"');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);

    await press('voice-orb');
    expect(track).toHaveBeenCalledWith('voice_started', { mode: 'mic', more: false });
    expect(mockSpeech.hints).toContain('greek yogurt');
    expect(text()).toContain('Listening');
    expect(text()).toContain('Tap the mic when you are done');

    await say('Two eggs, toast and a');
    expect(text()).toContain('Two eggs, toast and a');
    expect(allText(screen.getByTestId('voice-heard-foods'))).toEqual(expect.arrayContaining(['two eggs', 'toast']));
    await say('Two eggs, toast and a latte');
    expect(allText(screen.getByTestId('voice-heard-foods'))).toEqual(expect.arrayContaining(['two eggs', 'toast', 'a latte']));
    await done();

    expect(invoke).toHaveBeenCalledWith('voice-log', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', text: 'Two eggs, toast and a latte' } });
    expect(track).toHaveBeenCalledWith('voice_parsed', { items: 3, missed: 0, via: 'ai' });
    expect(text()).toContain('Found 3 foods');
    expect(text()).toContain('+20g');
    expect(text()).toContain('Gets you to 80g of 112g');
    expect(screen.queryByTestId('voice-bar-target')).toBeNull();
    expect(text()).toContain('452 cal');
    expect(text()).toContain('Scrambled eggs');
    expect(text()).toContain('Oat milk latte');
    expect(text()).toContain('Estimate');
    expect(text()).toContain('Log all 3');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);

    await press('voice-item-0-more');
    expect(allText(screen.getByTestId('voice-item-0-amount'))).toEqual(['2 1/2 large']);
    expect(allText(screen.getByTestId('voice-item-0-protein'))).toEqual(['+15g']);
    await press('voice-item-2-remove');
    expect(text()).not.toContain('Oat milk latte');
    expect(text()).toContain('Log all 2');

    await press('voice-log-all');
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Scrambled eggs', portion: '2 large', servings: 1.25, caloriesPerServing: 182, proteinGPerServing: 12.2, isEstimate: true, source: 'manual' }),
      expect.objectContaining({ foodName: 'Whole wheat toast', portion: '1 slice', servings: 1, isEstimate: true, source: 'manual' }),
    ]);
    expect(track).toHaveBeenCalledWith('voice_logged', { items: 2 });
    expect(router.back).toHaveBeenCalled();
    expect(lastLogStore.get()).not.toBeNull();
  });

  it('stops by itself after a pause, and when the mic is tapped again', async () => {
    await open();
    await press('voice-orb');
    await say('a protein shake');
    await wait(2000);
    expect(mockSpeech.stopped).toBe(1);
    // The engine never said it ended, so it carries on with what it heard.
    await wait(1600);
    expect(invoke).toHaveBeenCalledWith('voice-log', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', text: 'a protein shake' } });

    await press('voice-start-over');
    await press('voice-orb');
    await say('a banana');
    await press('voice-orb');
    expect(mockSpeech.stopped).toBe(2);
    await done();
    expect(invoke).toHaveBeenLastCalledWith('voice-log', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', text: 'a banana' } });
  }, 20_000); // Waits out the real pause before it stops.

  it('Stage 45: with numbers off, reviews the foods with no calories or grams', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await open();
    await press('voice-orb');
    await say('two eggs, toast and a latte');
    await done();
    expect(text()).toContain('Found 3 foods');
    expect(allText(screen.getByTestId('voice-total-quiet')).join('')).toBe('3 foods heard. Numbers are off, so just check they look right.');
    expect(screen.queryByTestId('voice-total')).toBeNull();
    expect(allText(screen.getByTestId('voice-item-0-protein'))).toEqual(['1']);
    expect(text()).not.toMatch(/\+\d+g|\d+ cal|of 112g/);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('voice-log-all');
    expect(loggedMeals()).toHaveLength(3);
    await clearCalm('user-1', { erase: true });
  });

  it('adds more with Say more', async () => {
    await open();
    await press('voice-orb');
    await say('two eggs, toast and a latte');
    await done();
    invoke.mockResolvedValue({ data: { status: 'ok', items: [shake] }, error: null });
    await press('voice-say-more');
    expect(track).toHaveBeenCalledWith('voice_started', { mode: 'mic', more: true });
    await say('and a protein shake');
    await done();
    expect(text()).toContain('Found 4 foods');
    expect(text()).toContain('+50g');
    expect(text()).toContain('Gets you to 110g of 112g');
    expect(text()).toContain('Log all 4');
  });

  it('celebrates a protein target hit, and marks the target on the bar', async () => {
    invoke.mockResolvedValue({ data: { status: 'ok', items: [shake, { ...shake, food_name: 'Chicken breast', portion: '6 oz' }] }, error: null });
    await open();
    await press('voice-orb');
    await say('a protein shake and chicken breast');
    await done();
    expect(text()).toContain('120g of 112g. Protein target hit!');
    expect(screen.getByTestId('voice-bar-target')).toBeTruthy();
  });

  it('calls protein on a day already past the target a bonus', async () => {
    homeDataStore.set({
      server: {
        ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'),
        recentFrom: '2026-11-01T18:00:00.000Z',
        recentMeals: [meal({ foodName: 'Steak and eggs', proteinGPerServing: 120, proteinGAtLog: 120, loggedAt: '2026-12-07T15:00:00.000Z' })],
      },
      status: 'ready',
      loads: 1,
    });
    await open();
    await press('voice-orb');
    await say('two eggs, toast and a latte');
    await done();
    expect(text()).toContain('140g today, past your 112g target. Bonus protein!');
  });

  it("looks each food up in the food list when Claude can't answer, and offers search for what it can't find", async () => {
    invoke.mockResolvedValue({ data: { status: 'fallback' }, error: null });
    (searchFoods as jest.Mock).mockImplementation(async (q: string) => (q === 'egg' ? [eggFood] : []));
    await open();
    await press('voice-orb');
    await say('2 large eggs and a kombucha');
    await done();
    expect(searchFoods).toHaveBeenCalledWith('egg');
    expect(searchFoods).toHaveBeenCalledWith('kombucha');
    expect(track).toHaveBeenCalledWith('voice_parsed', { items: 1, missed: 1, via: 'list' });
    expect(text()).toContain('Found 1 food');
    expect(text()).toContain('Egg, whole, cooked, scrambled');
    expect(allText(screen.getByTestId('voice-item-0-amount'))).toEqual(['2 large']);
    expect(text()).not.toContain('Estimate');
    expect(text()).toContain('Not in the food list');
    expect(text()).toContain('a kombucha');
    expect(text()).toContain('Matched from the food list.');
    expect(text()).toContain('Log it');

    await fireEvent.press(screen.getByText('Search for it'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log', params: { mode: 'search', q: 'a kombucha' } });

    await press('voice-log-all');
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Egg, whole, cooked, scrambled', portion: '1 large', servings: 2, caloriesPerServing: 91, proteinGPerServing: 6.1, isEstimate: false, source: 'search' }),
    ]);
  });

  it('marks a world dish from the food list as an estimate (Stage 53)', async () => {
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'user_daily' }, error: null });
    const pupusa = { id: 9100010, name: 'Pupusa with beans and cheese', kcalPer100g: 230, proteinGPer100g: 9, portions: [{ label: '1 pupusa', grams: 130 }], estimate: true };
    (searchFoods as jest.Mock).mockResolvedValue([pupusa]);
    await open();
    await press('voice-orb');
    await say('two pupusas');
    await done();
    expect(text()).toContain('Estimate');
    await press('voice-log-all');
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Pupusa with beans and cheese', servings: 2, isEstimate: true, source: 'search' })]);
  });

  it('says so when the AI limit sent it to the food list', async () => {
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'user_daily' }, error: null });
    (searchFoods as jest.Mock).mockResolvedValue([eggFood]);
    await open();
    await press('voice-orb');
    await say('three eggs');
    await done();
    expect(text()).toContain('Out of AI reads for now, so these came from the food list.');
  });

  it("says it didn't catch anything, and when nothing said was food", async () => {
    await open();
    await press('voice-orb');
    await act(async () => mockSpeech.cb?.onProblem('no-speech'));
    await settle();
    expect(screen.getByTestId('voice-notice-noSpeech')).toBeTruthy();
    expect(mockSpeech.aborted).toBe(1);
    expect(text()).toContain('Tap and say what you ate');

    invoke.mockResolvedValue({ data: { status: 'ok', items: [] }, error: null });
    await press('voice-orb');
    await say('what a day honestly');
    await done();
    expect(screen.getByTestId('voice-notice-nothingFood')).toBeTruthy();
    expect(text()).toContain('No food in that one.');
  });

  it('offers typing and Settings when the mic is off', async () => {
    mockSpeech.granted = false;
    await open();
    await press('voice-orb');
    expect(screen.getByTestId('voice-notice-micOff')).toBeTruthy();
    expect(text()).toContain('Open Settings');
    expect(screen.getByTestId('voice-input')).toBeTruthy();
    expect(track).not.toHaveBeenCalledWith('voice_started', expect.anything());
  });

  it('reads what you type when there is no mic (Expo Go), and adds more the same way', async () => {
    mockSpeech.available = false;
    await open();
    expect(screen.getByTestId('voice-notice-noMic')).toBeTruthy();
    expect(screen.queryByTestId('voice-orb')).toBeNull();
    expect(screen.queryByTestId('voice-switch')).toBeNull();
    expect(screen.getByTestId('voice-read').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    await fireEvent.changeText(screen.getByTestId('voice-input'), 'two eggs, toast and a latte');
    await press('voice-read');
    expect(track).toHaveBeenCalledWith('voice_started', { mode: 'typed', more: false });
    expect(invoke).toHaveBeenCalledWith('voice-log', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', text: 'two eggs, toast and a latte' } });
    expect(text()).toContain('Found 3 foods');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    invoke.mockResolvedValue({ data: { status: 'ok', items: [shake] }, error: null });
    await fireEvent.changeText(screen.getByTestId('voice-input'), 'a protein shake');
    await press('voice-add-more');
    expect(track).toHaveBeenCalledWith('voice_started', { mode: 'typed', more: true });
    expect(text()).toContain('Found 4 foods');
  });

  it('keeps the plants and fiber Claude heard, for the plant garden (Stage 43)', async () => {
    invoke.mockResolvedValue({
      data: {
        status: 'ok',
        items: [
          { ...toast, fiber_g: 2, plants: ['whole wheat'] },
          { food_name: 'Overnight oats', portion: '1 jar', calories: 380, protein_g: 18, fiber_g: 9, plants: ['rolled oat', 'blueberry', 'chia seed'] },
        ],
      },
      error: null,
    });
    await open();
    await press('voice-orb');
    await say('toast and overnight oats');
    await done();
    await press('voice-log-all');
    const [first, second] = loggedMeals();
    expect(first).toMatchObject({ foodName: 'Whole wheat toast', plants: ['wheat'], fiberGPerServing: 2 });
    expect(second).toMatchObject({ foodName: 'Overnight oats', plants: ['oats', 'blueberry', 'chia'], fiberGPerServing: 9 });
  });

  it('switches between talking and typing', async () => {
    await open();
    await press('voice-switch');
    expect(screen.getByTestId('voice-input')).toBeTruthy();
    expect(screen.queryByTestId('voice-orb')).toBeNull();
    await press('voice-switch');
    expect(screen.getByTestId('voice-orb')).toBeTruthy();
  });

  it('adds to an earlier day, without today’s protein bar', async () => {
    params.mockReturnValue({ day: '2026-12-05', meal: 'dinner' });
    await open();
    expect(text()).toContain("Adding to Saturday's dinner");
    await press('voice-orb');
    await say('two eggs, toast and a latte');
    await done();
    expect(screen.queryByTestId('voice-gets-you')).toBeNull();
    await press('voice-log-all');
    const logged = loggedMeals();
    expect(logged).toHaveLength(3);
    expect(logged.every((m) => m.loggedAt.startsWith('2026-12-06'))).toBe(true);
  });

  it('hides calories when Home is protein only', async () => {
    await open({ ...profile, calorieView: 'protein_only' });
    await press('voice-orb');
    await say('two eggs, toast and a latte');
    await done();
    expect(text()).not.toMatch(/\bcal\b/);
    expect(text()).toContain('+20g');
  });

  it('moves with motion on, without breaking anything', async () => {
    await setReduceMotion(false);
    await open();
    await press('voice-orb');
    await act(async () => mockSpeech.cb?.onLevel(0.7));
    await say('a latte');
    await done();
    await wait(400);
    expect(text()).toContain('Found 3 foods');
  });
});
