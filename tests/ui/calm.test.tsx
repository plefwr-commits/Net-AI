// Stage 45: numbers off, hunger and fullness, and the gentle safety net, on
// Home, the day sheet, logging, Progress, Week Wrapped and the support page.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { GIFT_THINGS } from '@core/gift.ts';
import { wrapWeek } from '@core/weekWrapped.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { calmStore, clearCalm, type CalmData } from '@/calm/calm.ts';
import { copy } from '@/copy/en-US.ts';
import { clearFeel } from '@/feel/feel.ts';
import { resetGardenState } from '@/garden/garden.ts';
import { homeDataStore, shownNudgeStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { levelUpStore, resetLevelState } from '@/levels/levelState.ts';
import { earlierLogStore, lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { SupportScreen, TEXT_LINK } from '@/screens/calm/SupportScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { ConfirmMeal } from '@/screens/log/ConfirmMeal.tsx';
import { ProgressScreen } from '@/screens/progress/ProgressScreen.tsx';
import { VoiceItemCard } from '@/screens/voice/VoiceItemCard.tsx';
import { slidesFor, StoryCard } from '@/screens/wrapped/WeekWrappedScreen.tsx';
import { clearGifts } from '@/rewards/gifts.ts';
import { giftProgress, giftTitle } from '@/rewards/giftWords.ts';
import { resetSeasonState } from '@/seasons/seasonState.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
const words = (id: string) => allText(screen.getByTestId(id)).join('');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|skip(ped)?)\b/i;
const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };

async function setCalm(over: Partial<CalmData>) {
  await act(async () => calmStore.set({ userId: 'user-1', numbersOff: false, quietUntil: null, fullness: [], ...over }));
}

async function quietToasts() {
  await act(async () => {
    levelUpStore.set(null);
    badgeQueueStore.set([]);
    momentStore.set(null);
  });
}

async function renderHome(snapshot: ReturnType<typeof snapshotJson>, who: Profile = profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshot, error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await quietToasts();
}

// Two 500-calorie meals: under the 1,200 floor, so a light day.
const lightDay = (date: string) => [
  meal({ foodName: 'Toast', loggedAt: `${date}T15:00:00.000Z` }),
  meal({ foodName: 'Soup', loggedAt: `${date}T23:00:00.000Z` }),
];

beforeEach(async () => {
  jest.clearAllMocks();
  // 12pm in Chicago, Monday 2026-11-30. Only the clock is faked.
  jest.useFakeTimers({
    now: new Date('2026-11-30T18:00:00Z'),
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
      'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval',
      'clearInterval', 'setTimeout', 'clearTimeout',
    ],
  });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  shownNudgeStore.set(null);
  momentStore.set(null);
  appOpenStore.set({ openId: 1, momentShown: false });
  momentTriggerStore.set(null);
  lastLogStore.set(null);
  earlierLogStore.set(null);
  resetLevelState();
  resetBadgeState();
  resetSeasonState();
  resetGardenState();
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Numbers off on Home (Stage 45)', () => {
  it('fills the orb with meals and the ring with plants, with no calories or grams', async () => {
    await setCalm({ numbersOff: true });
    const oats = meal({ foodName: 'Oat bowl', loggedAt: '2026-11-30T14:00:00.000Z', plants: ['oats', 'banana'], fiberGPerServing: 6 });
    await renderHome(snapshotJson({ ...seen, meals: [oats] }));
    expect(words('calm-meals')).toBe('1');
    expect(words('calm-plants')).toBe('2 plants today');
    expect(screen.getByTestId('calorie-status').props.accessibilityLabel).toBe('1 meal and 2 plants today');
    expect(words('protein-line')).toBe('Off to a good start.');
    expect(screen.getByTestId('calm-legend')).toBeTruthy();
    for (const id of ['orb-number', 'protein-number', 'energy-legend', 'protein-status', 'fiber-pill', 'workout-bonus']) expect(screen.queryByTestId(id)).toBeNull();
    expect(screen.getByTestId('plants-pill')).toBeTruthy();
    expect(text()).not.toContain('1,590');
    expect(text()).not.toContain('under your max');
    expect(text()).not.toContain('112g');
    expect(screen.getByLabelText(/^Oat bowl, /).props.accessibilityLabel).not.toMatch(/\d+g|cal/);
    expect(screen.getByTestId('day-orb-2026-11-30').props.accessibilityLabel).toBe('Monday');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
  });

  it("asks for protein in today's gift without grams", async () => {
    for (const thing of GIFT_THINGS.filter((t) => t.startsWith('protein'))) {
      const step = { thing, current: 20, need: 56, progress: 0.4, done: false };
      expect(giftTitle(step)).toContain('56g');
      expect(giftProgress(step)).toBe('20 of 56g');
      expect(giftTitle(step, true)).not.toMatch(/\d+g/);
      expect(giftProgress(step, true)).toBeNull();
    }
    await AsyncStorage.setItem('net-ai/gift/v1/user-1', JSON.stringify({ today: { date: '2026-11-30', thing: 'protein_target' }, waiting: [], opened: [] }));
    await clearGifts(null, { erase: false });
    await setCalm({ numbersOff: true });
    await renderHome(snapshotJson({ ...seen, meals: [meal()] }));
    expect(allText(screen.getByTestId('gift-todo')).join(' ')).toContain('Fill up on protein today');
    expect(allText(screen.getByTestId('gift-todo')).join(' ')).not.toMatch(/\d/);
  });

  it('tells the day by its meals in the day sheet, with no grams', async () => {
    await setCalm({ numbersOff: true });
    const steak = meal({ foodName: 'Steak and eggs', caloriesPerServing: 700, proteinGPerServing: 120, proteinGAtLog: 120, loggedAt: '2026-11-30T15:00:00.000Z' });
    await renderHome(snapshotJson({ ...seen, meals: [steak] }));
    await fireEvent.press(screen.getByTestId('day-orb-2026-11-30'));
    expect(words('day-meals-count')).toBe('1');
    expect(screen.getByTestId('day-line').props.children).toBe('Off to a good start.');
    expect(allText(screen.getByTestId('day-sheet')).join(' ')).not.toMatch(/\d+g\b|\bcal\b|700/);
  });

  it('asks how full the meal just eaten left you, saves each tap, and shows it on the meal', async () => {
    await setCalm({ numbersOff: true });
    const lunch = meal({ foodName: 'Chicken wrap', loggedAt: '2026-11-30T16:30:00.000Z' });
    await renderHome(snapshotJson({ ...seen, meals: [lunch] }));
    expect(words('fullness-ask')).toBe('How was Chicken wrap?');
    expect(text()).toContain('No right answer. Just notice.');
    expect(screen.getByTestId('fullness-before-2').props.accessibilityLabel).toBe('Before: Hungry, 2 of 5');

    await fireEvent.press(screen.getByTestId('fullness-before-2'));
    expect(words('fullness-before-word')).toBe('Hungry');
    expect(track).toHaveBeenCalledWith('fullness_checked', { which: 'before' });
    expect(screen.queryByTestId('fullness-saved')).toBeNull();

    await fireEvent.press(screen.getByTestId('fullness-after-3'));
    expect(words('fullness-after-word')).toBe('Satisfied');
    expect(words('fullness-saved')).toBe('Noted. Listening to your body is a skill.');
    expect(calmStore.get().fullness).toEqual([{ mealId: lunch.id, date: '2026-11-30', before: 2, after: 3 }]);
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/calm/v1/user-1')) ?? '{}').fullness).toHaveLength(1);
    expect(words(`meal-felt-${lunch.id}`)).toBe('Satisfied');
    expect(screen.getByLabelText(/^Chicken wrap, /).props.accessibilityLabel).toContain('Felt: Satisfied');
  });

  it('only asks for 3 hours after a meal, and never with numbers on', async () => {
    const breakfast = meal({ foodName: 'Oat bowl', loggedAt: '2026-11-30T14:00:00.000Z' }); // 8am: 4 hours ago
    await setCalm({ numbersOff: true });
    await renderHome(snapshotJson({ ...seen, meals: [breakfast] }));
    expect(screen.queryByTestId('fullness-card')).toBeNull();
    await screen.unmount();

    await setCalm({ numbersOff: false });
    await renderHome(snapshotJson({ ...seen, meals: [meal({ loggedAt: '2026-11-30T17:00:00.000Z' })] }));
    expect(screen.queryByTestId('fullness-card')).toBeNull();
    expect(screen.getByTestId('orb-number')).toBeTruthy();
  });
});

describe('The gentle safety net on Home (Stage 45)', () => {
  const lightWeek = () => snapshotJson({ ...seen, meals: [...lightDay('2026-11-27'), ...lightDay('2026-11-28'), ...lightDay('2026-11-29')] });

  it('after 3 light days of the last 4, turns gentle: warm words, calories tucked away, no nudge', async () => {
    await renderHome(lightWeek());
    expect(screen.getByTestId('care-card')).toBeTruthy();
    expect(words('care-body')).toBe('3 of the last 4 days ran light on food. Your body works best with regular meals, and you deserve that.');
    expect(text()).toContain('Calories are tucked away for now.');
    expect(track).toHaveBeenCalledWith('care_shown', { days: 3 });
    expect(screen.queryByTestId('nudge-card')).toBeNull();
    // Classic view, but calories hide and protein leads.
    expect(screen.queryByTestId('orb-number')).toBeNull();
    expect(screen.getByTestId('protein-number')).toBeTruthy();
    expect(text()).not.toContain('under your max');
    expect(text()).not.toContain('1,590');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
  });

  it('turns numbers off from the card, and finds support', async () => {
    await renderHome(lightWeek());
    await fireEvent.press(screen.getByTestId('care-support'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/support', params: { from: 'care' } });
    expect(track).toHaveBeenCalledWith('care_action', { action: 'support' });

    await fireEvent.press(screen.getByTestId('care-numbers-off'));
    expect(track).toHaveBeenCalledWith('care_action', { action: 'numbers_off' });
    expect(track).toHaveBeenCalledWith('numbers_off_set', { on: true, from: 'care' });
    expect(calmStore.get().numbersOff).toBe(true);
    expect(screen.queryByTestId('care-numbers-off')).toBeNull();
    expect(screen.getByTestId('calm-meals')).toBeTruthy();
  });

  it('"I\'m okay" thanks them and keeps the card away for a week', async () => {
    await renderHome(lightWeek());
    await fireEvent.press(screen.getByTestId('care-okay'));
    expect(words('care-okay-note')).toBe('Got it. We are here if you need us.');
    expect(track).toHaveBeenCalledWith('care_action', { action: 'okay' });
    // It stays thanked until the card steps away (or they leave Home).
    expect(calmStore.get().quietUntil).toBeNull();
    await screen.unmount();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(calmStore.get().quietUntil).toBe('2026-12-06');
    await renderHome(lightWeek());
    expect(screen.queryByTestId('care-card')).toBeNull();
    expect(screen.queryByTestId('care-okay-note')).toBeNull();
    // Calories stay tucked away while the days are still light.
    expect(screen.queryByTestId('orb-number')).toBeNull();
  });

  it('stays away when only 2 days ran light', async () => {
    await renderHome(snapshotJson({ ...seen, meals: [...lightDay('2026-11-28'), ...lightDay('2026-11-29')] }));
    expect(screen.queryByTestId('care-card')).toBeNull();
    expect(screen.getByTestId('orb-number')).toBeTruthy();
  });
});

describe('Find support (Stage 45)', () => {
  const params = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
  afterEach(() => params.useLocalSearchParams.mockReturnValue({}));

  it('lists real places to turn, and each one opens', async () => {
    params.useLocalSearchParams.mockReturnValue({ from: 'care' });
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<SupportScreen />);
    expect(track).toHaveBeenCalledWith('support_opened', { from: 'care' });
    expect(words('support-title')).toBe('You deserve support');
    expect(text()).toContain('Talk to your doctor or a registered dietitian');
    expect(words('support-note')).toBe('Net AI is not a medical service. If you are in danger right now, call your local emergency number.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);

    await fireEvent.press(screen.getByTestId('support-text-action'));
    expect(openURL).toHaveBeenLastCalledWith(TEXT_LINK);
    expect(TEXT_LINK).toBe('sms:741741&body=HOME');
    expect(track).toHaveBeenCalledWith('support_contact', { kind: 'text' });
    await fireEvent.press(screen.getByTestId('support-call-action'));
    expect(openURL).toHaveBeenLastCalledWith('tel:988');
    await fireEvent.press(screen.getByTestId('support-abroad-action'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://findahelpline.com');
    expect(track).toHaveBeenCalledWith('support_contact', { kind: 'abroad' });
    openURL.mockRestore();
  });

  it('can turn numbers off right there, then says they are off', async () => {
    params.useLocalSearchParams.mockReturnValue({ from: 'nowhere' });
    await render(<SupportScreen />);
    expect(track).toHaveBeenCalledWith('support_opened', { from: 'settings' });
    await fireEvent.press(screen.getByTestId('support-numbers-action'));
    expect(track).toHaveBeenCalledWith('numbers_off_set', { on: true, from: 'support' });
    expect(calmStore.get().numbersOff).toBe(true);
    expect(screen.queryByTestId('support-numbers-action')).toBeNull();
    expect(text()).toContain('Numbers are off');
  });
});

describe('Logging with numbers off (Stage 45)', () => {
  const bowl = { name: 'Chicken bowl', source: 'search' as const, isEstimate: false, portions: [{ label: '1 bowl', caloriesPerServing: 550, proteinGPerServing: 40 }] };

  it('confirms a food with no calories or grams', async () => {
    await setCalm({ numbersOff: true });
    await render(<ConfirmMeal item={bowl} choice={{ portionIndex: 0, servings: 1, size: 1 }} onChange={jest.fn()} />);
    expect(words('confirm-totals')).toBe('Numbers are off. Log it and notice how it feels.');
    expect(text()).not.toMatch(/550|40g/);
    await screen.unmount();
    await setCalm({ numbersOff: false });
    await render(<ConfirmMeal item={bowl} choice={{ portionIndex: 0, servings: 1, size: 1 }} onChange={jest.fn()} />);
    expect(words('confirm-totals')).toContain('550');
  });

  it('numbers each food heard instead of showing its grams', async () => {
    await setCalm({ numbersOff: true });
    const item = { key: 'k', name: 'Two eggs', portion: '2 eggs', caloriesPerServing: 140, proteinGPerServing: 12, servings: 1, isEstimate: false, source: 'search' as const };
    await render(<VoiceItemCard item={item} index={1} showCalories={false} onServings={jest.fn()} onRemove={jest.fn()} />);
    expect(words('voice-item-1-protein')).toBe('2');
    expect(text()).not.toMatch(/12g|140/);
  });
});

describe('Progress and Week Wrapped with numbers off (Stage 45)', () => {
  it('trades the protein chart for how full meals left you this week', async () => {
    await cacheProfile(profile);
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-11-30T17:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z', recentMeals: [meal({ loggedAt: '2026-11-30T15:00:00.000Z' })] },
      status: 'ready',
      loads: 1,
    });
    await setCalm({
      numbersOff: true,
      fullness: [
        { mealId: 'a', date: '2026-11-30', before: 2, after: 3 },
        { mealId: 'b', date: '2026-11-28', before: 2, after: 1 },
        { mealId: 'c', date: '2026-11-10', before: 2, after: 3 },
      ],
    });
    await render(<ProgressScreen />);
    expect(words('progress-fullness')).toBe('1 of 2 rated meals this week ended comfortable');
    expect(text()).toContain(copy.calm.progressNote);
    expect(screen.queryAllByTestId(/^bar-/)).toHaveLength(0);
    expect(screen.getByTestId('progress-streak')).toBeTruthy();
    await screen.unmount();

    await setCalm({ numbersOff: true });
    await render(<ProgressScreen />);
    expect(words('progress-fullness')).toBe('No right answer. Just notice.');
    await screen.unmount();
    await setCalm({ numbersOff: false });
    await render(<ProgressScreen />);
    expect(screen.queryByTestId('progress-calm')).toBeNull();
    expect(screen.getAllByTestId(/^bar-/)).toHaveLength(7);
    await screen.unmount();
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  });

  it('tells the week with no grams: no protein slide, and meals on the card', async () => {
    const w = { ...wrapWeek({ weekStart: '2026-11-23', through: '2026-11-29', scores: [], meals: [], timeZone: 'America/Chicago', sleep: [], sleepMin: 7 }), daysLogged: 4, totalProteinG: 380, mealCount: 9 };
    expect(slidesFor(w)).toContain('protein');
    expect(slidesFor(w, true)).not.toContain('protein');
    await setCalm({ numbersOff: true });
    await render(<StoryCard wrapped={w} width={360} />);
    expect(text()).toContain(copy.wrapped.cardMeals);
    expect(text()).not.toContain(copy.wrapped.cardProtein);
    expect(text()).not.toContain('380g');
  });
});
