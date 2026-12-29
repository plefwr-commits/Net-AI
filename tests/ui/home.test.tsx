import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import { sessionStore } from '@/auth/session.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { firstWeekStore } from '@/firstWeek/firstWeek.ts';
import { homeDataStore, shownNudgeStore } from '@/home/homeData.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { track } from '@/analytics/index.ts';
import { requestWhatFits } from '@/home/whatFitsApi.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { earlierLogStore, lastLogStore, logMeal, logMeals, momentTriggerStore } from '@/meals/mealActions.ts';
import { clearGifts, giftReadyStore } from '@/rewards/gifts.ts';
import { logWorkout } from '@/workouts/workoutActions.ts';
import { resetSoundsForTests, soundsOnStore } from '@/lib/sounds.ts';
import { createAudioPlayer } from 'expo-audio';
import { setOutboxForTests } from '@/offline/index.ts';
import { router } from 'expo-router';
import { Dimensions } from 'react-native';

import { chefSessionStore } from '@/cook/chefSession.ts';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { newFirstWeek } from '@core/firstWeek.ts';

import { levelUpStore, resetLevelState, xpGainStore } from '@/levels/levelState.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { resetSeasonState } from '@/seasons/seasonState.ts';
import { gardenStageStore, resetGardenState } from '@/garden/garden.ts';
import { clearFeel, feelStore } from '@/feel/feel.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { nudgeDismissedStore } from '@/personal/nudge.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;

/** A man's Today: "What fits next?" is his gold button. A woman's is "What should I eat?" (tests/ui/eat.test.tsx). */
const man: Profile = { ...profile, sex: 'male' };

let server: SwitchableServer;

async function renderHome(snapshot: ReturnType<typeof snapshotJson>, who: Profile = profile) {
  // Stage 25: these tests check every card, so "More for today" starts open.
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshot, error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const text = () => allText(screen.toJSON()).join(' | ');

const GIFT_KEY = 'net-ai/gift/v1/user-1';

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
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  server = new SwitchableServer();
  setOutboxForTests('user-1', testOutbox(server));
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
  // A gift for something these tests don't do, so none arrives in the middle of one.
  await clearGifts('user-1', { erase: true });
  await AsyncStorage.setItem(GIFT_KEY, JSON.stringify({ today: { date: '2026-11-30', thing: 'swap' }, waiting: [], opened: [{ date: '2026-11-20', thing: 'plant', card: 'egg' }] }));
  await clearFeel('user-1', { erase: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Home', () => {
  it('loads with one request, with one amber button and no banned words', async () => {
    // Monday 12pm is inside the recap window: mark it seen so this test is only about the request.
    await renderHome(snapshotJson({ momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('home_snapshot', { p_tz: 'America/Chicago' });
    expect(text()).toContain('1,590');
    expect(text()).toContain('under your max');
    expect(text()).toContain('112g to go');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
  });

  it('updates the orb, ring and streak the instant a meal is logged, then shows the first-meal milestone', async () => {
    await renderHome(snapshotJson({ profile: man, momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }), man);
    (requestWhatFits as jest.Mock).mockResolvedValue({
      status: 'ok',
      suggestion: { name: 'Greek yogurt bowl', portion: '1 cup', kind: 'snack', calories: 220, protein_g: 30 },
      atMax: false,
    });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    expect(screen.getByTestId('what-fits-protein')).toBeTruthy();
    expect(text()).toContain('+30g protein');
    await fireEvent.press(screen.getByTestId('what-fits-log'));
    // No waiting on the network: the numbers already reflect the meal.
    expect(text()).toContain('1,600'); // his max is 1,820
    expect(text()).toContain('82g to go');
    expect(screen.getByTestId('streak').props.accessibilityLabel).toContain('1 day');
    expect(text()).toContain('Greek yogurt bowl');
    expect(screen.getByTestId('moment-title').props.children).toBe('First meal logged');
  });

  it('Stage 34: foods logged together (Talk to log) get one burst that counts them all', async () => {
    // The chips float up only with motion on. Home's flame and orb loop forever, and in
    // tests each pass of a loop ends on a real 16ms timer, so on a slow machine act() never
    // sees a quiet moment. Every timer and frame here waits for the test to move the clock.
    jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z'), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] });
    await setReduceMotion(false);
    moreOpenStore.set(true);
    rpc.mockResolvedValue({ data: snapshotJson({ momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }), error: null });
    await cacheProfile(profile);
    await render(<HomeScreen />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100);
    });
    const food = (foodName: string, kcal: number, protein: number) => ({
      foodName,
      portion: '1 serving',
      servings: 1,
      caloriesPerServing: kcal,
      proteinGPerServing: protein,
      isEstimate: true,
      source: 'manual' as const,
    });
    await act(async () => {
      logMeals([food('Scrambled eggs', 182, 12), food('Toast', 160, 4), food('Protein shake', 160, 30)]);
    });
    // Two seconds of frames: long enough for the counts to roll to their new numbers.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(text()).toContain('+46g protein');
    expect(text()).toContain('+502 cal');
    expect(text()).toContain('+1 new plant'); // Stage 43: the toast is the week's first plant
    expect(text()).toContain('66g to go');
    expect(lastLogStore.get()?.together).toHaveLength(3);
    await setReduceMotion(true);
  }, 15_000); // Headroom for a slow machine; the clock above keeps it from running away.

  it('Stage 15: What fits next shows how to make it, and cooking it in Chef mode logs it', async () => {
    await renderHome(snapshotJson({ profile: man, momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }), man);
    (requestWhatFits as jest.Mock).mockResolvedValue({
      status: 'ok',
      suggestion: {
        name: 'Greek yogurt bowl',
        portion: '1 cup',
        kind: 'snack',
        calories: 220,
        protein_g: 30,
        ingredients: ['1 cup Greek yogurt', '1/2 cup berries'],
        steps: ['Spoon the yogurt into a bowl.', 'Top with the berries.'],
      },
      atMax: false,
    });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    expect(text()).toContain('How to make it');
    await fireEvent.press(screen.getByTestId('what-fits-cook'));
    expect(router.push).toHaveBeenCalledWith('/cook');
    const session = chefSessionStore.get();
    expect(session?.recipe).toEqual(expect.objectContaining({ name: 'Greek yogurt bowl', proteinG: 30, steps: ['Spoon the yogurt into a bowl.', 'Top with the berries.'] }));
    await act(async () => session?.onMade());
    expect(text()).toContain('Greek yogurt bowl');
    expect(text()).toContain('82g to go');
    expect(screen.queryByTestId('what-fits-card')).toBeNull();
  });

  it('Stage 15: no How to make it when the suggestion came without a recipe', async () => {
    await renderHome(snapshotJson({ profile: man, momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }), man);
    (requestWhatFits as jest.Mock).mockResolvedValue({
      status: 'ok',
      suggestion: { name: 'Greek yogurt bowl', portion: '1 cup', kind: 'snack', calories: 220, protein_g: 30 },
      atMax: false,
    });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    expect(screen.queryByTestId('what-fits-cook')).toBeNull();
  });

  it('shows over the max as a neutral fact, with a full orb', async () => {
    await renderHome(
      snapshotJson({
        meals: [meal({ caloriesPerServing: 1710, proteinGPerServing: 74, proteinGAtLog: 74 })],
        milestones: ['first_meal'],
        momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }],
      }),
    );
    expect(screen.getByTestId('calorie-status').props.accessibilityLabel).toBe('120 over your max. Tomorrow resets.');
    expect(text()).toContain('Tomorrow resets.');
  });

  it('shows a Gain user a target, never "under"', async () => {
    await renderHome(
      snapshotJson({ profile: { ...profile, goal: 'gain' }, momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }),
      { ...profile, goal: 'gain' },
    );
    expect(screen.getByTestId('calorie-status').props.accessibilityLabel).toBe('2,290 to your target');
    expect(text()).not.toMatch(/under/i);
  });

  it('deletes a meal and updates Home at once', async () => {
    const m = meal({ caloriesPerServing: 400 });
    await renderHome(snapshotJson({ meals: [m], milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }));
    expect(text()).toContain('1,190');
    await fireEvent.press(screen.getByTestId(`meal-delete-${m.id}`));
    expect(screen.queryByTestId(`meal-${m.id}`)).toBeNull();
    expect(text()).toContain('1,590');
  });

  it('edits a portion without any celebration', async () => {
    const m = meal({ caloriesPerServing: 400, proteinGPerServing: 60, proteinGAtLog: 60 });
    await renderHome(snapshotJson({ meals: [m], milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }));
    await fireEvent.press(screen.getByTestId(`meal-edit-${m.id}`));
    await fireEvent.press(screen.getByTestId('servings-2'));
    // 120g now clears the 112g target, but an edit never celebrates.
    expect(text()).toContain('Protein hit');
    expect(screen.queryByTestId('moment')).toBeNull();
  });

  it('says "Still saving" after 3 seconds, and offers Retry when a save fails, without losing the meal', async () => {
    await renderHome(snapshotJson({ profile: man, momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] }), man);
    server.hang = true;
    (requestWhatFits as jest.Mock).mockResolvedValue({
      status: 'ok',
      suggestion: { name: 'Turkey wrap', portion: '1 wrap', kind: 'meal', calories: 400, protein_g: 32 },
      atMax: false,
    });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    await fireEvent.press(screen.getByTestId('what-fits-log'));
    await fireEvent.press(screen.getByTestId('moment')); // close the first-meal milestone
    expect(text()).not.toContain('Still saving');

    // 3 seconds later the save is still out: say so, never block.
    await act(async () => {
      jest.setSystemTime(new Date('2026-11-30T18:00:04Z'));
      await new Promise((resolve) => setTimeout(resolve, 1100));
    });
    expect(text()).toContain('Still saving');
    expect(text()).toContain('Turkey wrap');

    // The save fails: the meal stays, with a Retry link.
    server.hang = false;
    server.online = false;
    await act(async () => {
      server.failHanging();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(text()).toContain('Not saved yet');
    expect(text()).toContain('Turkey wrap');

    server.online = true;
    await fireEvent.press(screen.getByText('Retry'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(server.received.some((op) => op.kind === 'meal_insert')).toBe(true);
    expect(text()).not.toMatch(/Not saved yet|Still saving/);
    expect(text()).toContain('Turkey wrap');
  });

  it('shows the under-fueled nudge inline after 8pm', async () => {
    jest.setSystemTime(new Date('2026-12-01T02:30:00Z')); // 8:30pm in Chicago
    await renderHome(
      snapshotJson({
        meals: [meal({ caloriesPerServing: 300 }), meal({ caloriesPerServing: 400, loggedAt: '2026-11-30T23:00:00.000Z' })],
        milestones: ['first_meal'],
        momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }],
      }),
    );
    expect(screen.getByTestId('nudge-card')).toBeTruthy();
    expect(text()).toContain('Today ran light. A protein-rich snack would help you recover.');
    expect(screen.queryByTestId('moment')).toBeNull();
  });

  it('plays the protein win when a log crosses the target, once', async () => {
    // 90g so far today; the first-time milestones are already behind them.
    const today = [1, 2, 3].map((i) => meal({ loggedAt: `2026-11-30T1${i}:00:00.000Z` }));
    await renderHome(
      snapshotJson({
        profile: man,
        meals: today,
        milestones: ['first_meal', 'first_protein_hit'],
        momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }],
      }),
      man,
    );
    expect(screen.queryByTestId('moment')).toBeNull();
    (requestWhatFits as jest.Mock).mockResolvedValue({
      status: 'ok',
      suggestion: { name: 'Protein shake', portion: '1 shake', kind: 'snack', calories: 220, protein_g: 30 },
      atMax: false,
    });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    await fireEvent.press(screen.getByTestId('what-fits-log'));
    expect(screen.getByTestId('moment-title').props.children).toBe('Protein hit. Strong day.');
    expect(track).toHaveBeenCalledWith('protein_target_hit');
    await fireEvent.press(screen.getByTestId('moment'));
    expect(screen.queryByTestId('moment')).toBeNull();
  });

  it("shows last week's recap with its four numbers, and never calories or weight", async () => {
    const lastWeek = [
      meal({ loggedAt: '2026-11-23T18:00:00.000Z', proteinGPerServing: 60, proteinGAtLog: 60 }),
      meal({ loggedAt: '2026-11-23T19:00:00.000Z', proteinGPerServing: 60, proteinGAtLog: 60 }),
      meal({ loggedAt: '2026-11-25T18:00:00.000Z', proteinGPerServing: 120, proteinGAtLog: 120 }),
      meal({ loggedAt: '2026-11-27T18:00:00.000Z', source: 'swap', swapId: '30000000-0000-4000-8000-000000000001', swapOption: 1, countsAsSwap: true }),
    ];
    await renderHome(snapshotJson({ meals: lastWeek, milestones: ['first_meal', 'first_protein_hit', 'first_swap'] }));
    expect(screen.getByTestId('moment-title').props.children).toBe('Your week');
    const shown = text();
    expect(shown).toContain('Nov 23 to Nov 29');
    // Each number sits above its label.
    expect(shown).toContain('2 | Protein days hit');
    expect(shown).toContain('4 | Meals logged');
    expect(shown).toContain('1 | Flips made');
    expect(shown).toContain('Current streak');
    const moment = shown.slice(shown.lastIndexOf('Your week'));
    expect(moment).not.toMatch(/\b(cal|calories|weight|under|max)\b/i);
    expect(track).toHaveBeenCalledWith('recap_viewed');
  });

  it('shows one full-screen moment per open, milestone before recap', async () => {
    // A milestone and the Monday recap are both due (the meal is recent, so no welcome back comes first).
    await renderHome(snapshotJson({ meals: [meal({ loggedAt: '2026-11-27T18:00:00.000Z' })] }));
    expect(screen.getByTestId('moment-title').props.children).toBe('First meal logged');
    await fireEvent.press(screen.getByTestId('moment'));
    expect(screen.queryByTestId('moment')).toBeNull();
    // Same open: nothing else. Next open: the recap.
    await act(async () => {
      appOpenStore.set({ openId: 2, momentShown: false });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByTestId('moment-title').props.children).toBe('Your week');
  });
});

describe('Pace card', () => {
  // Logs on three days (the recap for last week is already seen).
  const threeDays = () => [
    meal({ loggedAt: '2026-11-28T18:00:00.000Z' }),
    meal({ loggedAt: '2026-11-29T18:00:00.000Z' }),
    meal({ loggedAt: '2026-11-30T15:00:00.000Z' }),
  ];
  const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };

  it('appears once there are 3 days with a log, and "Not now" puts it away for good', async () => {
    await renderHome(snapshotJson({ meals: threeDays(), ...seen }));
    expect(screen.getByTestId('pace-card')).toBeTruthy();
    expect(text()).toContain('Set your target weight and pace.');
    expect(track).toHaveBeenCalledWith('pace_card_shown');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1); // still only What fits next
    await fireEvent.press(screen.getByTestId('pace-card-dismiss'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(track).toHaveBeenCalledWith('pace_card_dismissed');
    expect(saveProfile).toHaveBeenCalledWith('user-1', expect.objectContaining({ paceCardDismissed: true }));
    expect(profileStore.get()?.paceCardDismissed).toBe(true);
    expect(screen.queryByTestId('pace-card')).toBeNull();
  });

  it('opens the Plan screen', async () => {
    await renderHome(snapshotJson({ meals: threeDays(), ...seen }));
    await fireEvent.press(screen.getByTestId('pace-card-open'));
    expect(router.push).toHaveBeenCalledWith('/settings/plan');
  });

  it('never shows before the 3rd day, for Maintain, or once a target is set', async () => {
    await renderHome(snapshotJson({ meals: threeDays().slice(1), ...seen }));
    expect(screen.queryByTestId('pace-card')).toBeNull();
    await act(async () => cacheProfile({ ...profile, goal: 'maintain' }));
    expect(screen.queryByTestId('pace-card')).toBeNull();
    await act(async () => cacheProfile({ ...profile, targetWeightKg: 63.5 }));
    expect(screen.queryByTestId('pace-card')).toBeNull();
  });
});

describe('Morning check-in', () => {
  // Monday Nov 30, 8am in Chicago. Last week's recap is already seen, so the check-in has the slot.
  const MORNING = new Date('2026-11-30T14:00:00Z');
  const recapSeen = { kind: 'weekly_recap', period_key: '2026-11-23' };
  const sent = () => [...server.received];
  const seenOps = () =>
    sent().flatMap((op) => (op.kind === 'moment_seen' ? [`${op.momentKind}:${op.periodKey}`] : []));

  async function flush() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it('greets the first morning open with yesterday and asks how they slept, then opens the check-in (Stage 23)', async () => {
    jest.setSystemTime(MORNING);
    // Yesterday (Nov 29): protein hit with 120g.
    const yesterday = [1, 2, 3, 4].map((i) => meal({ loggedAt: `2026-11-29T1${i}:00:00.000Z` }));
    await renderHome(snapshotJson({ meals: yesterday, milestones: ['first_meal', 'first_protein_hit'], momentsSeen: [recapSeen] }));
    expect(screen.getByTestId('moment-title').props.children).toBe('Yesterday: protein hit, 120g.');
    expect(text()).toContain('Good morning');
    expect(within(screen.getByTestId('checkin-sleep')).getByText('How did you sleep?')).toBeTruthy();
    expect(track).toHaveBeenCalledWith('checkin_shown', { line: 'protein' });
    await flush();
    expect(seenOps()).toContain('checkin:2026-11-30');
    await fireEvent.press(within(screen.getByTestId('checkin-sleep')).getByTestId('gm-mood-4'));
    expect(track).toHaveBeenCalledWith('checkin_log_tapped');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/checkin', params: { quality: '4' } });
    expect(screen.queryByTestId('moment')).toBeNull();
  });

  it('closes on "Not now", and never mentions calories under the max, weight or anything missed', async () => {
    jest.setSystemTime(MORNING);
    await renderHome(snapshotJson({ milestones: ['first_meal'], momentsSeen: [recapSeen] }));
    expect(screen.getByTestId('moment-title').props.children).toBe('New day, fresh start.');
    const shown = text().slice(text().indexOf('Good morning'));
    expect(shown).not.toMatch(/\b(under|weight|missed|only|left|remaining)\b/i);
    await fireEvent.press(screen.getByTestId('checkin-not-now'));
    expect(track).toHaveBeenCalledWith('checkin_dismissed');
    expect(screen.queryByTestId('moment')).toBeNull();
  });

  it('says "ran light" in place of the Yesterday nudge, which then never shows', async () => {
    jest.setSystemTime(MORNING);
    const light = [meal({ loggedAt: '2026-11-29T14:00:00.000Z', caloriesPerServing: 400 }), meal({ loggedAt: '2026-11-29T19:00:00.000Z', caloriesPerServing: 400 })];
    await renderHome(snapshotJson({ meals: light, milestones: ['first_meal'], momentsSeen: [recapSeen] }));
    expect(screen.getByTestId('moment-title').props.children).toBe('Yesterday ran light. A protein-rich breakfast would help.');
    expect(screen.queryByTestId('nudge-card')).toBeNull();
    await flush();
    expect(seenOps()).toEqual(expect.arrayContaining(['checkin:2026-11-30', 'underfueled_nudge:2026-11-29']));
    await fireEvent.press(screen.getByTestId('checkin-not-now'));
    expect(screen.queryByTestId('nudge-card')).toBeNull();
  });

  it('gives way to a milestone, and that morning it does not come back', async () => {
    jest.setSystemTime(MORNING);
    await renderHome(snapshotJson({ meals: [meal({ loggedAt: '2026-11-29T14:00:00.000Z' })], momentsSeen: [recapSeen] }));
    expect(screen.getByTestId('moment-title').props.children).toBe('First meal logged');
    await flush();
    expect(seenOps()).toContain('checkin:2026-11-30');
    await fireEvent.press(screen.getByTestId('moment'));
    await act(async () => {
      appOpenStore.set({ openId: 2, momentShown: false });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByTestId('checkin-sleep')).toBeNull();
  });

  it('after "Not now", Home still offers the sleep check-in (Stage 23)', async () => {
    jest.setSystemTime(MORNING);
    // Women part 1: the feel-good check-in asks about sleep instead, when it's on.
    await renderHome(snapshotJson({ milestones: ['first_meal'], momentsSeen: [recapSeen], profile: man }), man);
    await fireEvent.press(screen.getByTestId('checkin-not-now'));
    await flush();
    expect(screen.getByTestId('checkin-prompt')).toBeTruthy();
    await fireEvent.press(within(screen.getByTestId('checkin-prompt')).getByTestId('gm-mood-2'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/checkin', params: { quality: '2' } });
  });

  it('does not come after 11am', async () => {
    await renderHome(snapshotJson({ milestones: ['first_meal'], momentsSeen: [recapSeen] })); // noon
    expect(screen.queryByTestId('checkin-sleep')).toBeNull();
  });
});

describe('Coach line', () => {
  const threeDays = () => ['2026-11-28', '2026-11-29', '2026-11-30'].map((d) => meal({ loggedAt: `${d}T15:00:00.000Z` }));
  const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
  const coachOps = () => server.received.filter((op) => op.kind === 'coach_shown');

  it('shows one true line from the logs, with where it came from, and records it once', async () => {
    await renderHome(snapshotJson({ meals: threeDays(), ...seen }));
    expect(screen.getByTestId('coach-line').props.children).toBe('3 days logged in a row. Keep it lit.');
    expect(screen.getByTestId('coach-source').props.children).toBe('From your logging streak.');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(coachOps()).toEqual([expect.objectContaining({ kind: 'coach_shown', date: '2026-11-30', templateKey: 'streak' })]);
    expect(track).toHaveBeenCalledWith('coach_line_shown', { template: 'streak' });
  });

  it("keeps today's line without recording it again", async () => {
    await renderHome(snapshotJson({ meals: threeDays(), ...seen, coachShown: [{ date: '2026-11-30', template_key: 'streak' }] }));
    expect(screen.getByTestId('coach-line')).toBeTruthy();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(coachOps()).toEqual([]);
  });

  it('says nothing before 3 days with logs', async () => {
    await renderHome(snapshotJson({ meals: threeDays().slice(1), ...seen }));
    expect(screen.queryByTestId('coach-line')).toBeNull();
  });
});

describe('Home: workouts (Stage 3)', () => {
  const seen = { momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }], milestones: ['first_meal'] };

  it("adds half of today's workout burn to the max, says so, and lists the workout", async () => {
    await renderHome(snapshotJson({ ...seen, workouts: [workout(), workout({ date: '2026-11-29', burnLogged: 900, burnHigh: 1000 })] }));
    expect(text()).toContain('1,750'); // 1,590 + half of 310 (rounded to 160)
    expect(screen.getByTestId('workout-bonus')).toBeTruthy();
    expect(text()).toContain('+160 cal from workouts');
    expect(text()).toContain('Run, 30 min');
    expect(text()).toContain('Moderate, about 310 cal');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
  });

  it('takes a deleted workout back off the max at once', async () => {
    const w = workout();
    await renderHome(snapshotJson({ ...seen, workouts: [w] }));
    await fireEvent.press(screen.getByTestId(`workout-delete-${w.id}`));
    expect(text()).toContain('1,590');
    expect(screen.queryByTestId('workout-bonus')).toBeNull();
    expect(track).toHaveBeenCalledWith('workout_deleted');
  });

  it('shows the level with its XP, and a log earns XP right away', async () => {
    await renderHome(snapshotJson({ profile: man, ...seen, meals: [meal({ proteinGPerServing: 120, proteinGAtLog: 120 })] }), man);
    // 20 for the day, 10 for the meal, 24 for 120g of protein.
    expect(screen.getByTestId('level-badge').props.accessibilityLabel).toBe('Level 1, Sprout. 54 of 100 XP to the next level.');
    (requestWhatFits as jest.Mock).mockResolvedValue({
      status: 'ok',
      suggestion: { name: 'Greek yogurt bowl', portion: '1 cup', kind: 'snack', calories: 220, protein_g: 30 },
      atMax: false,
    });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    await fireEvent.press(screen.getByTestId('what-fits-log'));
    expect(xpGainStore.get()?.amount).toBe(16); // +10 for the meal, +6 for 30g
    expect(screen.getByTestId('level-badge').props.accessibilityLabel).toBe('Level 1, Sprout. 70 of 100 XP to the next level.');
  });

  it('celebrates a new level once, and quietly records the level on first sight', async () => {
    const big = Array.from({ length: 6 }, (_, i) =>
      meal({ proteinGPerServing: 35, proteinGAtLog: 35, loggedAt: `2026-11-29T1${i}:00:00.000Z` }),
    ); // 120 XP: level 2
    await AsyncStorage.setItem('net-ai/level-seen/v1/user-1', '1');
    // The first-protein milestone is already seen, so no full-screen moment holds the card back.
    await renderHome(snapshotJson({ ...seen, milestones: ['first_meal', 'first_protein_hit'], meals: big }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByTestId('level-up')).toBeTruthy();
    expect(text()).toContain("You're Spark now. Keep showing up.");
    expect(track).toHaveBeenCalledWith('level_up', { level: 2 });
    await fireEvent.press(screen.getByTestId('level-up'));
    expect(levelUpStore.get()).toBeNull();
    expect(await AsyncStorage.getItem('net-ai/level-seen/v1/user-1')).toBe('2');
  });

  it('celebrates a new trophy once, after any level-up, and a smaller step not at all (Stage 28)', async () => {
    // Two full weeks, Nov 16 to 29: past the first 600 points, short of 1,200.
    const meals = Array.from({ length: 14 }, (_, i) => meal({ proteinGPerServing: 112, proteinGAtLog: 112, loggedAt: `2026-11-${16 + i}T18:00:00.000Z` }));
    await AsyncStorage.setItem('net-ai/level-seen/v1/user-1', '50');
    await AsyncStorage.setItem('net-ai/season-seen/v1/user-1', JSON.stringify({ season: 12, tier: 3 }));
    await renderHome(snapshotJson({ ...seen, milestones: ['first_meal', 'first_protein_hit', 'streak_7'], meals }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      badgeQueueStore.set([]);
      momentStore.set(null);
    });
    expect(screen.getByTestId('trophy-won')).toBeTruthy();
    expect(text()).toContain('Bronze trophy');
    await fireEvent.press(screen.getByTestId('trophy-won'));
    expect(screen.queryByTestId('trophy-won')).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/season-seen/v1/user-1'))!).season).toBe(12);
  });

  it('waits for a full-screen moment to close before celebrating the level', async () => {
    const big = Array.from({ length: 6 }, (_, i) =>
      meal({ proteinGPerServing: 35, proteinGAtLog: 35, loggedAt: `2026-11-29T1${i}:00:00.000Z` }),
    );
    await AsyncStorage.setItem('net-ai/level-seen/v1/user-1', '1');
    await renderHome(snapshotJson({ ...seen, meals: big })); // the first protein hit is still to celebrate
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByTestId('moment')).toBeTruthy();
    expect(screen.queryByTestId('level-up')).toBeNull();
    await fireEvent.press(screen.getByTestId('moment'));
    expect(screen.getByTestId('level-up')).toBeTruthy();
  });

  it('celebrates a new badge tier, but records old progress quietly on a new phone', async () => {
    const swap = meal({ source: 'swap', swapId: '20000000-0000-4000-8000-000000000001', swapOption: 0, countsAsSwap: true });
    // A new phone: nothing recorded yet, so the first swap's badge is noted without a celebration.
    await AsyncStorage.removeItem('net-ai/badges-shown/v1/user-1');
    await renderHome(snapshotJson({ ...seen, milestones: ['first_meal', 'first_swap'], meals: [swap] }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByTestId('badge-earned')).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/badges-shown/v1/user-1')) ?? '{}')).toMatchObject({ swapper: 1 });
  });

  it('shows a new badge tier earned on this phone, once', async () => {
    resetBadgeState();
    await AsyncStorage.setItem('net-ai/badges-shown/v1/user-1', '{}');
    const swap = meal({ source: 'swap', swapId: '20000000-0000-4000-8000-000000000001', swapOption: 0, countsAsSwap: true });
    await renderHome(snapshotJson({ ...seen, milestones: ['first_meal', 'first_swap'], meals: [swap] }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByTestId('badge-earned')).toBeTruthy();
    expect(text()).toContain('Bronze Flipper');
    expect(track).toHaveBeenCalledWith('badge_earned', { badge: 'swapper', tier: 1 });
    await fireEvent.press(screen.getByTestId('badge-earned'));
    expect(badgeQueueStore.get()).toEqual([]);
  });

  it('plays a soft sound for a log, and none with sounds off', async () => {
    const played = () => (createAudioPlayer as jest.Mock).mock.results.flatMap((r) => (r.value.play as jest.Mock).mock.calls).length;
    (requestWhatFits as jest.Mock).mockResolvedValue({
      status: 'ok',
      suggestion: { name: 'Greek yogurt bowl', portion: '1 cup', kind: 'snack', calories: 220, protein_g: 30 },
      atMax: false,
    });
    resetSoundsForTests();
    soundsOnStore.set(false);
    await renderHome(snapshotJson({ ...seen, profile: man }), man);
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    await fireEvent.press(screen.getByTestId('what-fits-log'));
    expect(played()).toBe(0);

    soundsOnStore.set(true);
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    await fireEvent.press(screen.getByTestId('what-fits-log'));
    expect(played()).toBeGreaterThan(0);
  });

  it('the very first time, the one button is the first meal, with what fits right under it', async () => {
    await renderHome(snapshotJson({ profile: man, ...seen, milestones: [] }), man);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).toContain('Your meals land here, with the photos you take.');
    await fireEvent.press(screen.getByTestId('first-meal'));
    expect(router.push).toHaveBeenCalledWith('/log');
    expect(screen.getByTestId('what-fits-button')).toHaveTextContent('Not sure what to eat? See what fits');
  });

  it('opens Rewards from the level badge', async () => {
    await renderHome(snapshotJson(seen));
    await fireEvent.press(screen.getByTestId('level-badge'));
    expect(router.push).toHaveBeenCalledWith('/rewards');
  });

  it("asks for one small thing, and opens a gift with a food card inside once it's done (Rewards)", async () => {
    await AsyncStorage.clear(); // no Home cache from another test
    await AsyncStorage.setItem(GIFT_KEY, JSON.stringify({ today: { date: '2026-11-30', thing: 'two_meals' }, waiting: [], opened: [] }));
    await setReduceMotion(true);
    await renderHome(snapshotJson({ ...seen, meals: [meal()] }));
    expect(allText(screen.getByTestId('gift-thing')).join('')).toBe('Log two meals');
    expect(allText(screen.getByTestId('gift-progress')).join('')).toBe('1 of 2');
    expect(screen.queryByTestId('gift-dot-2026-11-30')).toBeNull();
    expect(screen.queryByTestId('level-badge-gift')).toBeNull();
    await fireEvent.press(screen.getByTestId('gift-go'));
    expect(router.push).toHaveBeenCalledWith('/log');

    await act(async () => {
      logMeal({ foodName: 'Salmon bowl', portion: '1 bowl', servings: 1, caloriesPerServing: 500, proteinGPerServing: 40, isEstimate: true, source: 'search' });
    });
    await act(async () => {
      levelUpStore.set(null);
      badgeQueueStore.set([]);
      momentStore.set(null);
    });
    expect(screen.getByTestId('gift-ready')).toBeTruthy();
    expect(screen.getByTestId('gift-ready-toast')).toBeTruthy();
    expect(screen.getByTestId('level-badge-gift')).toBeTruthy();
    expect(track).toHaveBeenCalledWith('quest_done', { quest: 'two_meals' });
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);

    await fireEvent.press(screen.getByTestId('gift-open'));
    expect(screen.getByTestId('gift-moment')).toBeTruthy();
    expect(allText(screen.getByTestId('gift-moment-title')).join('')).toBe('A new food card');
    expect(allText(screen.getByTestId('gift-moment-count')).join('')).toBe('1 of 27 cards found');
    expect(track).toHaveBeenCalledWith('quests_all_done');
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('gift-keep'));
    expect(screen.queryByTestId('gift-moment')).toBeNull();
    expect(screen.getByTestId('gift-opened')).toBeTruthy();
    expect(screen.queryByTestId('level-badge-gift')).toBeNull();
    expect(screen.getByTestId('gift-dot-2026-11-30')).toBeTruthy();
    const kept = JSON.parse((await AsyncStorage.getItem(GIFT_KEY))!);
    expect(kept.waiting).toEqual([]);
    expect(kept.opened).toEqual([{ date: '2026-11-30', thing: 'two_meals', card: expect.any(String) }]);
    await setReduceMotion(false);
  });

  it('shows the day as rings by default, or as the liquid orb when picked', async () => {
    await renderHome(snapshotJson(seen));
    expect(screen.getByTestId('home-rings')).toBeTruthy();
    expect(screen.queryByTestId('home-orb')).toBeNull();
  });

  it('shows the liquid orb with the same numbers when the orb look is picked', async () => {
    const orb = { ...profile, homeStyle: 'orb' as const, theme: 'ocean' as const };
    await renderHome(snapshotJson({ ...seen, profile: orb }), orb);
    expect(screen.getByTestId('home-orb')).toBeTruthy();
    expect(screen.queryByTestId('home-rings')).toBeNull();
    expect(text()).toContain('1,590');
    expect(text()).toContain('112g to go');
  });

  it('leads with protein (Stage 29): the grams in the middle, energy in small print', async () => {
    const lead = { ...profile, calorieView: 'protein_first' as const };
    await renderHome(snapshotJson({ ...seen, profile: lead, meals: [meal({ caloriesPerServing: 500, proteinGPerServing: 40, proteinGAtLog: 40, loggedAt: '2026-11-30T15:00:00.000Z' })] }), lead);
    expect(screen.getByTestId('protein-number')).toBeTruthy();
    expect(screen.queryByTestId('orb-number')).toBeNull();
    expect(screen.getByTestId('protein-center-label').props.children).toBe('of 112g protein');
    expect(text()).toContain('Energy: 1,090 under your max');
    expect(screen.getByTestId('calorie-status').props.accessibilityLabel).toBe('72g to go. 1,090 under your max');
    expect(text()).toContain('500 cal'); // the meal row still has its calories
  });

  it('says protein is done once: the ring keeps the grams, the line under it says the rest', async () => {
    const lead = { ...profile, calorieView: 'protein_first' as const };
    await renderHome(snapshotJson({ ...seen, milestones: ['first_meal', 'first_protein_hit'], profile: lead, meals: [meal({ proteinGPerServing: 120, proteinGAtLog: 120, loggedAt: '2026-11-30T15:00:00.000Z' })] }), lead);
    expect(screen.getByTestId('protein-center-label').props.children).toBe('of 112g protein');
    expect(screen.getByTestId('protein-line').props.children).toBe('Protein hit');
    // (The win's own celebration, over Home, isn't Home saying it again.)
    expect(text().split('Protein hit. Strong day.')[0].match(/protein hit/gi)).toHaveLength(1);
  });

  it('"Protein only" shows no calorie numbers on Home at all', async () => {
    const quiet = { ...profile, calorieView: 'protein_only' as const };
    await renderHome(
      snapshotJson({
        ...seen,
        profile: quiet,
        meals: [meal({ caloriesPerServing: 500, proteinGPerServing: 40, proteinGAtLog: 40, loggedAt: '2026-11-30T15:00:00.000Z' })],
        workouts: [workout()],
      }),
      quiet,
    );
    expect(screen.getByTestId('protein-number')).toBeTruthy();
    expect(text()).not.toMatch(/\bcal\b|under your max|over your max|to your target|1,090/);
    expect(screen.queryByTestId('workout-bonus')).toBeNull();
    expect(screen.getByTestId('calorie-status').props.accessibilityLabel).toBe('72g to go');
    expect(screen.getByTestId('home-rings')).toBeTruthy(); // the rings still fill
  });

  it("shows this week's day orbs, and a tap tells the story of that day", async () => {
    // Today is Monday 2026-11-30; Sunday (yesterday) is last week, so this week starts today.
    await renderHome(
      snapshotJson({
        ...seen,
        meals: [
          meal({ foodName: 'Steak and eggs', caloriesPerServing: 700, proteinGPerServing: 120, proteinGAtLog: 120, loggedAt: '2026-11-30T15:00:00.000Z' }),
        ],
      }),
    );
    expect(screen.getByTestId('day-orb-2026-11-30').props.accessibilityLabel).toBe('Monday: 120g protein, target hit');
    expect(screen.getByTestId('day-orb-2026-12-06').props.accessibilityLabel).toBe('Sunday, still to come');
    await fireEvent.press(screen.getByTestId('day-orb-2026-11-30'));
    expect(screen.getByTestId('day-title').props.children).toBe('Monday, November 30');
    expect(screen.getByTestId('day-line').props.children).toBe('Protein target hit. That was a strong day.');
    expect(text()).toContain('Steak and eggs');
    expect(track).toHaveBeenCalledWith('day_orb_opened', { today: true });
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    await fireEvent.press(screen.getByTestId('day-close'));
    expect(screen.queryByTestId('day-sheet')).toBeNull();
  });

  it("changes a meal's portion or deletes it from the day sheet, asking twice before deleting", async () => {
    const steak = meal({ foodName: 'Steak and eggs', caloriesPerServing: 700, proteinGPerServing: 70, proteinGAtLog: 70, loggedAt: '2026-11-30T15:00:00.000Z' });
    await renderHome(snapshotJson({ ...seen, meals: [steak] }));
    await fireEvent.press(screen.getByTestId('day-orb-2026-11-30'));
    expect(screen.getByTestId(`day-meal-${steak.id}`).props.accessibilityHint).toBe('Change the portion or delete it');
    await fireEvent.press(screen.getByTestId(`day-meal-${steak.id}`));
    expect(screen.getByTestId('portion-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('servings-2'));
    expect(text()).toContain('140g');
    await fireEvent.press(screen.getByTestId('portion-delete'));
    expect(text()).toContain('Tap again to delete it');
    expect(screen.queryByTestId(`day-meal-${steak.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('portion-delete'));
    expect(screen.queryByTestId('portion-sheet')).toBeNull();
    expect(screen.queryByTestId(`day-meal-${steak.id}`)).toBeNull();
    expect(screen.getByTestId('day-line').props.children).toBe('Nothing logged. A fresh start is one meal away.');
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
  });

  it('adds a forgotten meal to an earlier day: the sheet opens on that day with the meal marked, and the streak catches up', async () => {
    // Friday and Sunday logged, Saturday forgotten: two missed days would have ended it, so it's 1 before.
    await renderHome(
      snapshotJson({
        ...seen,
        meals: [
          meal({ loggedAt: '2026-11-27T18:00:00.000Z' }),
          meal({ loggedAt: '2026-11-25T18:00:00.000Z' }),
          meal({ loggedAt: '2026-11-29T18:00:00.000Z' }),
        ],
      }),
    );
    expect(screen.getByTestId('streak').props.accessibilityLabel).toContain('1 day');
    // Today's own sheet has no Add: today uses the +.
    await fireEvent.press(screen.getByTestId('day-orb-2026-11-30'));
    expect(screen.queryByTestId('day-add')).toBeNull();
    await fireEvent.press(screen.getByTestId('day-close'));

    const played = () => (createAudioPlayer as jest.Mock).mock.results.flatMap((r) => (r.value.play as jest.Mock).mock.calls).length;
    resetSoundsForTests();
    soundsOnStore.set(true);
    let added: ReturnType<typeof logMeal> = null;
    await act(async () => {
      added = logMeal(
        { foodName: 'Chicken wrap', portion: '1 wrap', servings: 1, caloriesPerServing: 450, proteinGPerServing: 35, isEstimate: false, source: 'search' },
        { day: '2026-11-28', atMs: Date.parse('2026-11-28T18:30:00.000Z') },
      );
    });
    expect(screen.getByTestId('day-title').props.children).toBe('Saturday, November 28');
    expect(screen.getByTestId(`day-meal-${added!.id}`)).toBeTruthy();
    expect(text()).toContain('Chicken wrap');
    expect(text()).toContain('Just added');
    expect(track).toHaveBeenCalledWith('meal_logged', { source: 'search', earlierDay: true });
    expect(lastLogStore.get()).toBeNull();
    expect(played()).toBeGreaterThan(0);
    expect(screen.getByTestId('streak').props.accessibilityLabel).toContain('3 days');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);

    // A celebration waits for the sheet to close.
    await act(async () => levelUpStore.set(3));
    expect(screen.queryByTestId('level-up')).toBeNull();

    // Another one for Saturday, from its sheet.
    await fireEvent.press(screen.getByTestId('day-add'));
    expect(screen.getByTestId('level-up')).toBeTruthy();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log', params: { day: '2026-11-28' } });
    expect(screen.queryByTestId('day-sheet')).toBeNull();
    expect(earlierLogStore.get()).toBeNull();
  });

  it('puts Craving Flip and Power Up on Home, with what each has earned', async () => {
    await renderHome(
      snapshotJson({
        ...seen,
        workouts: [workout({ loggedAt: '2026-11-30T14:00:00.000Z' })],
      }),
    );
    expect(screen.getByTestId('home-flip-stat').props.children).toBe('Flip your first');
    expect(screen.getByTestId('home-power-stat').props.children).toBe('1 this week');
    expect(text()).toContain('Craving Flip');
    expect(text()).toContain('+25 XP');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('home-flip'));
    expect(router.push).toHaveBeenCalledWith('/swap');
    await fireEvent.press(screen.getByTestId('home-power'));
    expect(router.push).toHaveBeenCalledWith('/workout');
  });

  it('celebrates a personal best when a Power Up beats one, with +XP', async () => {
    await renderHome(snapshotJson({ ...seen, workouts: [workout({ date: '2026-11-30', minutes: 30 })] }));
    const { logWorkout, newBestStore } = jest.requireActual('@/workouts/workoutActions.ts');
    await act(async () => {
      // One celebration card at a time: clear anything an earlier card left queued.
      levelUpStore.set(null);
      badgeQueueStore.set([]);
      logWorkout({ activity: 'run', intensity: 'moderate', minutes: 50, weightKg: 70 });
    });
    expect(screen.getByTestId('new-best')).toBeTruthy();
    expect(text()).toContain('New personal best!');
    expect(text()).toContain('Longest Power Up yet: 50 min.');
    expect(text()).toContain('+15 XP');
    expect(track).toHaveBeenCalledWith('workout_logged', { activity: 'run', intensity: 'moderate', minutes: 50, best: 'longest,bestDayMinutes,bestWeekCount' });
    newBestStore.set(null);
  });

  it('Cook this: shuffles recipes for the meal, cooks one step by step, and logs it', async () => {
    const { cookStore, currentRecipe } = jest.requireActual('@/screens/home/CookCard.tsx');
    cookStore.set({ meal: null, offset: 0 });
    await renderHome(snapshotJson({ ...seen, profile: man }), man);
    // Noon: lunch.
    expect(screen.getByTestId('cook-meal-lunch').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    const first = currentRecipe('lunch', 0, '2026-11-30');
    expect(screen.getByTestId('cook-name').props.children).toBe(first.name);
    await fireEvent.press(screen.getByTestId('cook-shuffle'));
    const second = currentRecipe('lunch', 1, '2026-11-30');
    expect(second.name).not.toBe(first.name);
    expect(screen.getByTestId('cook-name').props.children).toBe(second.name);
    await fireEvent.press(screen.getByTestId('cook-meal-breakfast'));
    const breakfast = currentRecipe('breakfast', 0, '2026-11-30');
    expect(screen.getByTestId('cook-name').props.children).toBe(breakfast.name);

    // Let's cook opens Chef mode on the recipe; "I made it" there logs one serving here.
    await fireEvent.press(screen.getByTestId('cook-open'));
    expect(router.push).toHaveBeenCalledWith('/cook');
    const session = chefSessionStore.get();
    expect(session?.recipe).toEqual(expect.objectContaining({ name: breakfast.name, proteinG: breakfast.proteinG, steps: breakfast.steps }));
    await act(async () => session?.onMade());
    expect(track).toHaveBeenCalledWith('meal_idea_logged', { meal: 'breakfast', from: 'cook_this' });
    expect(text()).toContain(breakfast.name);
    expect(screen.getByTestId('cook-count').props.children).toBe("You've cooked 1 lately. Chef!");
    await fireEvent.press(screen.getByTestId('cook-more'));
    expect(router.navigate).toHaveBeenCalledWith('/ideas');
    cookStore.set({ meal: null, offset: 0 });
  });

  it('Stage 11: greets them by name, in the first week with a line for what matters most, and celebrates by name', async () => {
    const sam = { ...profile, displayName: 'Sam', focus: 'strength' as const };
    firstWeekStore.set({ userId: 'user-1', record: { ...newFirstWeek('2026-11-28'), skipped: true } });
    await renderHome(snapshotJson({ ...seen, profile: sam }), sam);
    expect(screen.getByTestId('home-title').props.children).toBe('Good\u00A0afternoon, Sam'); // noon
    expect(screen.getByTestId('focus-line').props.children).toBe("Protein builds strength. Let's feed it.");
    expect(screen.queryByTestId('make-it-yours')).toBeNull();
    await act(async () => levelUpStore.set(4));
    expect(text()).toContain('Level 4, Sam!');
    levelUpStore.set(null);
    // After the first week the same sentence every day would be wallpaper.
    await act(async () => firstWeekStore.set({ userId: 'user-1', record: null }));
    expect(screen.queryByTestId('focus-line')).toBeNull();
  });

  it('asks profiles from before Stage 11 to make it theirs, until they do or say not now', async () => {
    await renderHome(snapshotJson(seen));
    expect(screen.getByTestId('home-title').props.children).toBe('Today');
    expect(screen.getByTestId('make-it-yours')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('make-it-yours-open'));
    expect(router.push).toHaveBeenCalledWith('/settings/personal');
    await fireEvent.press(screen.getByTestId('make-it-yours-dismiss'));
    expect(screen.queryByTestId('make-it-yours')).toBeNull();
    nudgeDismissedStore.set(null);
  });

  it('Cook this follows how they eat, and says why a pick is for them', async () => {
    const { cookStore } = jest.requireActual('@/screens/home/CookCard.tsx');
    cookStore.set({ meal: 'dinner', offset: 0 });
    const vegan = { ...man, diet: 'vegan' as const, focus: 'strength' as const };
    await renderHome(snapshotJson({ ...seen, profile: vegan }), vegan);
    const { RECIPES } = jest.requireActual('@core/recipes.ts');
    const name = screen.getByTestId('cook-name').props.children;
    expect(RECIPES.find((r: { name: string }) => r.name === name).diet).toBe('vegan');
    expect(screen.getByTestId('cook-reason').props.children).toMatch(/^Picked for your strength: \d+g protein$/);
    cookStore.set({ meal: null, offset: 0 });
  });

  it('Stage 11: peeks at their health score and opens the Health hub', async () => {
    await renderHome(snapshotJson({ ...seen, meals: [meal()] }));
    expect(screen.getByTestId('health-peek')).toBeTruthy();
    expect(screen.getByTestId('health-peek-score').props.children).toMatch(/^\d+$/);
    await fireEvent.press(screen.getByTestId('health-peek'));
    expect(router.navigate).toHaveBeenCalledWith('/health');
  });

  it('opens streak freezes from the streak tile (Stage 56) and Your progress from the swap tile', async () => {
    await renderHome(snapshotJson(seen));
    await fireEvent.press(screen.getByTestId('streak'));
    await fireEvent.press(screen.getByTestId('swap-counter'));
    expect(router.push).toHaveBeenNthCalledWith(1, { pathname: '/freezes', params: { from: 'home' } });
    expect(router.push).toHaveBeenNthCalledWith(2, '/progress');
  });

  it('opens the workout screen from Add, and invites a first log with no workouts yet', async () => {
    await renderHome(snapshotJson(seen));
    expect(text()).toContain("Moved today? Log it and it adds to today's max.");
    await fireEvent.press(screen.getByTestId('add-workout'));
    expect(router.push).toHaveBeenCalledWith('/workout');
  });

  it('adds nothing with the share off, but still lists the workout', async () => {
    const off = { ...profile, burnShare: 0 };
    await renderHome(snapshotJson({ ...seen, profile: off, workouts: [workout()] }), off);
    expect(text()).toContain('1,590');
    expect(screen.queryByTestId('workout-bonus')).toBeNull();
    expect(text()).toContain('Run, 30 min');
  });

  it("sends today's workout bonus with What fits next", async () => {
    await renderHome(snapshotJson({ profile: man, ...seen, workouts: [workout()] }), man);
    (requestWhatFits as jest.Mock).mockResolvedValue({ status: 'fallback' });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    expect(requestWhatFits).toHaveBeenCalledWith({ kcal: 0, proteinG: 0, workoutBonusKcal: 160 });
  });

  it("answers What fits next with the app's own recipe when the AI can't, and logs it in one tap", async () => {
    await renderHome(snapshotJson({ ...seen, profile: man }), man);
    (requestWhatFits as jest.Mock).mockResolvedValue({ status: 'limit', scope: 'user_daily' });
    await fireEvent.press(screen.getByTestId('what-fits-button'));
    expect(screen.getByTestId('what-fits-protein')).toBeTruthy();
    expect(screen.getByTestId('what-fits-house-line').props.children).toBe("That's today's AI. These are Net AI's own recipes, picked for your day.");
    expect(screen.getByTestId('what-fits-cook')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('what-fits-log'));
    expect(screen.queryByTestId('what-fits-card')).toBeNull();
    expect(screen.queryByTestId('noMealsYet')).toBeNull();
  });
});

describe("Home's Now feed (Stage 25)", () => {
  it('shows three cards for right now and opens the rest from More for today', async () => {
    await renderHome(snapshotJson({ milestones: ['first_meal'] }));
    await act(async () => moreOpenStore.set(false));
    expect(screen.getByTestId('now-title').props.children).toBe('Your afternoon'); // noon
    expect(screen.getAllByTestId(/^now-(help|kind|checkin|tonight|cook|gift|garden|feel|noticed|power|day|score|stats)$/)).toHaveLength(3);
    expect(screen.queryByTestId('streak')).toBeNull(); // in More, closed
    expect(allText(screen.toJSON()).join(' ')).toMatch(/\d+ more for today/);
    await fireEvent.press(screen.getByTestId('more-toggle'));
    expect(screen.getByTestId('streak')).toBeTruthy();
    expect(allText(screen.toJSON()).join(' ')).toContain('Show less');
  });
});

describe('Plant garden on Home (Stage 43)', () => {
  const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
  const NINE = ['oats', 'banana', 'black beans', 'corn', 'avocado', 'spinach', 'tomato', 'onion', 'apple'];
  const planted = (keys: string[]) =>
    keys.map((key, i) => meal({ foodName: `Meal with ${key}`, loggedAt: `2026-11-30T14:${String(i).padStart(2, '0')}:00.000Z`, plants: [key], fiberGPerServing: 3 }));
  const food = (foodName: string, plants?: string[]) => ({
    foodName,
    portion: '1 bowl',
    servings: 1,
    caloriesPerServing: 300,
    proteinGPerServing: 20,
    isEstimate: true,
    source: 'manual' as const,
    ...(plants ? { plants, fiberGPerServing: 6 } : {}),
  });
  beforeEach(async () => {
    // Home keeps its last snapshot on the phone; start each test without one.
    await AsyncStorage.clear();
  });
  async function quietToasts() {
    await act(async () => {
      levelUpStore.set(null);
      badgeQueueStore.set([]);
      giftReadyStore.set(null);
      momentStore.set(null);
    });
  }

  // A phone's browser has the least room: what to do next comes before the small print.
  it('shows the main button before the fiber on a short page, and after it on a full one', async () => {
    const full = Dimensions.get('window');
    const order = () => screen.getAllByTestId(/^(eat-button|what-fits-button|fiber-pill)$/).map((n) => (n.props.testID === 'fiber-pill' ? 'fiber' : 'button'));
    try {
      await renderHome(snapshotJson({ ...seen, meals: planted(['oats']) }));
      expect(order()).toEqual(['fiber', 'button']);
      await act(async () => Dimensions.set({ window: { ...full, width: 390, height: 664 } }));
      expect(order()).toEqual(['button', 'fiber']);
    } finally {
      await act(async () => Dimensions.set({ window: full }));
    }
  });

  it("puts today's fiber and the week's plants under protein, each opening the garden", async () => {
    await renderHome(snapshotJson({ ...seen, meals: planted(['oats', 'black beans']) }));
    expect(screen.getByTestId('fiber-pill').props.accessibilityLabel).toMatch(/^Fiber today: 6 grams of \d+$/);
    expect(allText(screen.getByTestId('fiber-grams')).join('')).toMatch(/^6g of \d+g$/);
    expect(allText(screen.getByTestId('plants-count')).join('')).toBe('2');
    expect(screen.getByTestId('plants-pill').props.accessibilityLabel).toBe('2 different plants this week');
    await fireEvent.press(screen.getByTestId('fiber-pill'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/garden', params: { from: 'pill' } });
    await fireEvent.press(screen.getByTestId('plants-pill'));
    expect(router.push).toHaveBeenCalledTimes(2);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
  });

  it('counts plants the moment a meal is logged, even before it saves', async () => {
    await renderHome(snapshotJson({ ...seen, meals: planted(['oats']) }));
    expect(allText(screen.getByTestId('plants-count')).join('')).toBe('1');
    await act(async () => {
      logMeal(food('Chickpea curry', ['chickpeas', 'tomato', 'onion']));
    });
    expect(allText(screen.getByTestId('plants-count')).join('')).toBe('4');
    expect(allText(screen.getByTestId('fiber-grams')).join('')).toMatch(/^9g of \d+g$/);
  });

  it('shows the garden card in the feed with one easy plant to try next', async () => {
    await renderHome(snapshotJson({ ...seen, meals: planted(['oats', 'banana', 'apple']) }));
    expect(allText(screen.getByTestId('garden-card-count')).join('')).toBe('3 plants');
    expect(allText(screen.getByTestId('garden-card-line')).join('')).toBe('Every new plant grows another flower.');
    expect(allText(screen.getByTestId('garden-card-next')).join('')).toMatch(/^Try next: /);
    await fireEvent.press(screen.getByTestId('garden-card'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/garden', params: { from: 'card' } });
  });

  it('celebrates 10 plants once, when a log reaches it', async () => {
    await renderHome(snapshotJson({ ...seen, meals: planted(NINE) }));
    expect(screen.queryByTestId('garden-stage-toast')).toBeNull();
    await act(async () => {
      logMeal(food('Lentil soup', ['lentils', 'carrot']));
    });
    await quietToasts();
    expect(gardenStageStore.get()).toEqual({ weekStart: '2026-11-30', stage: 10 });
    expect(screen.getByTestId('garden-stage-toast')).toBeTruthy();
    expect(text()).toContain('10 plants this week');
    expect(text()).toContain('Your garden is sprouting. Keep the variety coming.');
    expect(track).toHaveBeenCalledWith('garden_stage', { stage: 10 });
    // Another plant in the same stage does not celebrate again.
    await act(async () => gardenStageStore.set(null));
    await act(async () => {
      logMeal(food('Kale salad', ['kale']));
    });
    await quietToasts();
    expect(screen.queryByTestId('garden-stage-toast')).toBeNull();
  });

  it('does not celebrate a stage already reached when Home first loads', async () => {
    await renderHome(snapshotJson({ ...seen, meals: planted([...NINE, 'kale', 'lentils']) }));
    await quietToasts();
    expect(screen.queryByTestId('garden-stage-toast')).toBeNull();
    expect(track).not.toHaveBeenCalledWith('garden_stage', expect.anything());
  });
});

// Women part 1: women get the feel-good check-in instead (feelGood.test.tsx). For men, this card stays.
describe('Food and feel on Home (Stage 44)', () => {
  const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('saves a feel check once all three rows are tapped, then shows how the afternoon felt', async () => {
    await renderHome(snapshotJson({ ...seen, profile: man }), man);
    expect(allText(screen.getByTestId('feel-ask')).join('')).toBe('How do you feel this afternoon?');
    await fireEvent.press(screen.getByTestId('feel-energy-4'));
    await fireEvent.press(screen.getByTestId('feel-mood-5'));
    expect(allText(screen.getByTestId('feel-energy-word')).join('')).toBe('Good');
    expect(allText(screen.getByTestId('feel-mood-word')).join('')).toBe('Great');
    expect(screen.getByTestId('feel-energy-4').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(screen.getByTestId('feel-energy-4').props.accessibilityLabel).toBe('Energy: Good, 4 of 5');
    // Two of three: nothing saved yet.
    expect(feelStore.get().checks).toEqual([]);
    await fireEvent.press(screen.getByTestId('feel-gut-2'));
    expect(feelStore.get().checks).toEqual([expect.objectContaining({ date: '2026-11-30', slot: 'afternoon', energy: 4, mood: 5, gut: 2 })]);
    expect(track).toHaveBeenCalledWith('feel_checked', { slot: 'afternoon' });
    expect(allText(screen.getByTestId('feel-saved')).join('')).toBe('Checked in this afternoon');
    expect(screen.getByTestId('feel-saved-note')).toBeTruthy();
    expect(allText(screen.getByTestId('feel-chip-gut')).join(' ')).toBe('Tummy Unsettled');
    expect(allText(screen.getByTestId('feel-week-count')).join('')).toBe('1 feel check this week');
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/feel/v1/user-1')) ?? '{}').checks).toHaveLength(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('can change the check, and opens the lab', async () => {
    await renderHome(snapshotJson({ ...seen, profile: man }), man);
    for (const id of ['feel-energy-2', 'feel-mood-3', 'feel-gut-4']) await fireEvent.press(screen.getByTestId(id));
    await fireEvent.press(screen.getByTestId('feel-change'));
    expect(screen.getByTestId('feel-ask')).toBeTruthy();
    for (const id of ['feel-energy-5', 'feel-mood-5', 'feel-gut-5']) await fireEvent.press(screen.getByTestId(id));
    // Same slot, so it replaces the first one.
    expect(feelStore.get().checks).toEqual([expect.objectContaining({ energy: 5, mood: 5, gut: 5 })]);
    expect(allText(screen.getByTestId('feel-chip-energy')).join(' ')).toBe('Energy Buzzing');
    await fireEvent.press(screen.getByTestId('feel-open-lab'));
    expect(router.push).toHaveBeenCalledWith('/lab');
  });

  it("shows the lab's day on the card, and a waiting result jumps the card to second", async () => {
    await act(async () => feelStore.set({ userId: 'user-1', checks: [], runs: [{ key: 'five_plants', start: '2026-11-28', seen: false }] }));
    await renderHome(snapshotJson({ ...seen, profile: man }), man);
    expect(allText(screen.getByTestId('feel-lab-day')).join('')).toBe('Lab day 3 of 7: Five plants a day');
    await act(async () => feelStore.set({ userId: 'user-1', checks: [], runs: [{ key: 'five_plants', start: '2026-11-20', seen: false }] }));
    expect(screen.getByTestId('feel-result-ready')).toBeTruthy();
    expect(allText(screen.getByTestId('feel-open-lab')).join('')).toBe('See your result');
    await act(async () => moreOpenStore.set(false));
    const now = screen.getAllByTestId(/^now-(wrapped|crew|checkin|tonight|cook|gift|garden|feel|noticed|power|day|score|stats)$/).map((n) => n.props.testID);
    expect(now).toHaveLength(3);
    expect(now[1]).toBe('now-feel');
  });
});
