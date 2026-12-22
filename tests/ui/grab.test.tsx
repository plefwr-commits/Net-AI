import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Linking } from 'react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { GrabScreen } from '@/screens/cook/GrabScreen.tsx';
import { duration } from '@/theme/tokens.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn(async () => ({ data: { status: 'failed' }, error: null }));
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-clipboard', () => ({
  isPasteButtonAvailable: false,
  ClipboardPasteButton: () => null,
  getStringAsync: jest.fn(async () => ''),
  hasUrlAsync: jest.fn(async () => false),
}));
jest.mock('expo-sharing', () => ({ getSharedPayloads: jest.fn(() => []), clearSharedPayloads: jest.fn() }));

const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const params = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
const sam: Profile = { ...profile, displayName: 'Sam' };
const text = () => allText(screen.toJSON()).join(' | ');
const label = (testID: string) => allText(screen.getByTestId(testID)).filter((t) => /[\p{L}\p{N}]/u.test(t)).join(' ');
const BANNED = /\b(left|remaining|budgets?|goals?|skipp?ed|ate less|eating less|guilt.?free|cheat|bad food)\b/i;
let outbox: Outbox;
const ops = <K extends string>(kind: K) => outbox.ops().filter((op) => op.kind === kind);
const loggedMeals = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));

const TIKTOK = 'https://www.tiktok.com/@chefmaya/video/7301';
const INSTAGRAM = 'https://www.instagram.com/reel/Cx1/';
const CAPTION = 'Crispy chicken tacos! 1 lb chicken thighs, 8 tortillas, sour cream. Sear 6 min a side and fill.';

/** What the recipe-link function sends back for the tacos. */
const tacos = (over: Record<string, unknown> = {}) => ({
  found: 'recipe',
  name: 'Crispy chicken tacos',
  servings: 4,
  minutes: 35,
  ingredients: ['1 lb chicken thighs', '8 corn tortillas', '1/2 cup sour cream'],
  steps: ['Season the chicken.', 'Sear 6 minutes a side.', 'Warm the tortillas.', 'Fill and top.'],
  proteinG: 31,
  calories: 410,
  hook: '31g protein, ready in 35 minutes',
  headsUp: null,
  powerUps: [
    { key: 'up-0', name: 'Greek yogurt crema', ingredient: '1/2 cup plain Greek yogurt', replaces: 2, how: 'Use Greek yogurt in the crema.', proteinG: 4, calories: -20 },
    { key: 'up-1', name: 'Extra chicken', ingredient: '1/2 lb more chicken thighs', replaces: null, how: 'Sear the extra chicken with the rest.', proteinG: 12, calories: 80 },
  ],
  source: { site: 'tiktok', url: TIKTOK, author: 'Chef Maya' },
  via: 'ai',
  ...over,
});
const ok = (over: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({ data: { status: 'ok', recipe: tacos(over), ...extra }, error: null });

async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** The "Got it!" beat before the recipe shows. */
async function gotIt() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, duration.grabGotIt + 50));
  });
  await settle();
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await settle();
}

async function open(p: Record<string, string> = { from: 'cookbook' }, who: Profile = sam) {
  params.useLocalSearchParams.mockReturnValue(p);
  await cacheProfile(who);
  await render(<GrabScreen />);
  await settle();
}

/** Pastes a link in, grabs it, and waits for the recipe. */
async function grab(link = TIKTOK, reply = ok()) {
  invoke.mockResolvedValueOnce(reply);
  await fireEvent.changeText(screen.getByTestId('grab-input'), link);
  await press('grab-go');
  await gotIt();
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({
    now: new Date('2026-12-07T18:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'],
  });
  await AsyncStorage.clear();
  await setReduceMotion(true);
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  chefSessionStore.set(null);
  await clearShoppingList(null, { erase: false });
  invoke.mockResolvedValue({ data: { status: 'failed' }, error: null });
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [meal({ foodName: 'Greek yogurt', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T15:00:00.000Z' })],
    },
    status: 'ready',
    loads: 1,
  });
});

afterEach(async () => {
  jest.useRealTimers();
  await setReduceMotion(false);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  params.useLocalSearchParams.mockReturnValue({});
});

describe('Recipe from a link (Stage 38)', () => {
  it('asks for a link: the badge for its site lights up, and Grab is ready only for a real link', async () => {
    await open();
    expect(text()).toContain(copy.grab.title);
    for (const site of ['tiktok', 'instagram', 'youtube', 'web']) expect(screen.getByTestId(`grab-site-${site}`)).toBeTruthy();
    expect(screen.getByTestId('grab-go').props.accessibilityState).toMatchObject({ disabled: true });
    expect(text()).toContain(copy.grab.shareTip);
    expect(track).toHaveBeenCalledWith('recipe_link_opened', { from: 'cookbook' });

    await fireEvent.changeText(screen.getByTestId('grab-input'), 'tacos please');
    expect(screen.getByTestId('grab-not-link')).toBeTruthy();
    expect(screen.getByTestId('grab-go').props.accessibilityState).toMatchObject({ disabled: true });
    // A link to somewhere inside a network is not a link to grab.
    await fireEvent.changeText(screen.getByTestId('grab-input'), 'http://192.168.1.1/recipe');
    expect(screen.getByTestId('grab-not-link')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('grab-input'), `Look ${TIKTOK}`);
    expect(label('grab-detected')).toBe(copy.grab.detected('TikTok'));
    expect(screen.getByTestId('grab-site-tiktok').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('grab-site-instagram').props.accessibilityState).toMatchObject({ selected: false });
    await fireEvent.changeText(screen.getByTestId('grab-input'), 'allrecipes.com/recipe/1/tacos');
    expect(label('grab-detected')).toBe(copy.grab.detected('allrecipes.com'));
    expect(screen.getByTestId('grab-site-web').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('grab-go').props.accessibilityState).toMatchObject({ disabled: false });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('Paste fills in a copied link, and a copied link is pointed out', async () => {
    (Clipboard.hasUrlAsync as jest.Mock).mockResolvedValueOnce(true);
    await open();
    expect(screen.getByTestId('grab-copied')).toBeTruthy();
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce(`  ${TIKTOK}  `);
    await press('grab-paste');
    expect(screen.getByTestId('grab-input').props.value).toBe(TIKTOK);
    expect(screen.queryByTestId('grab-copied')).toBeNull();
    expect(label('grab-detected')).toBe(copy.grab.detected('TikTok'));
  });

  it('grabs the recipe: the orb reads it, then the dish with its creator, protein and where a serving gets today', async () => {
    await open();
    invoke.mockResolvedValueOnce(ok());
    await fireEvent.changeText(screen.getByTestId('grab-input'), TIKTOK);
    await press('grab-go');
    expect(invoke).toHaveBeenCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', url: TIKTOK } });
    expect(screen.getByTestId('grab-reading')).toBeTruthy();
    expect(screen.getByTestId('grab-got-it')).toBeTruthy();
    await gotIt();
    expect(label('grab-name')).toBe('Crispy chicken tacos');
    expect(label('grab-source')).toBe('From Chef Maya on TikTok');
    expect(label('grab-hook')).toBe('31g protein, ready in 35 minutes');
    expect(label('grab-protein')).toBe('31g');
    expect(screen.getByTestId('grab-packed')).toBeTruthy();
    expect(label('grab-calories')).toBe(copy.grab.calories(410));
    expect(screen.getByTestId('grab-bar')).toBeTruthy();
    expect(screen.getByTestId('grab-gets-you')).toBeTruthy();
    expect(text()).toContain(copy.grab.serves(4));
    expect(text()).toContain(copy.grab.minutes(35));
    // Three steps here, the rest in Chef mode.
    expect(text()).toContain('Warm the tortillas.');
    expect(text()).not.toContain('Fill and top.');
    expect(label('grab-more-steps')).toBe(copy.grab.moreSteps(1));
    expect(screen.queryByTestId('grab-note')).toBeNull();
    expect(screen.queryByTestId('grab-heads-up')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(track).toHaveBeenCalledWith('recipe_link_read', { status: 'ok', via: 'link', site: 'tiktok', found: 'recipe', powerUps: 2 });
    // The credit opens the original.
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await press('grab-source');
    expect(openURL).toHaveBeenCalledWith(TIKTOK);
  });

  it('power-ups add protein: the number grows and the ingredients change with them', async () => {
    await open();
    await grab();
    expect(label('grab-up-0')).toBe('Greek yogurt crema +4g');
    expect(screen.queryByTestId('grab-protein-added')).toBeNull();
    await press('grab-up-0');
    expect(screen.getByTestId('grab-up-0').props.accessibilityState).toMatchObject({ checked: true });
    expect(label('grab-protein')).toBe('35g');
    expect(label('grab-protein-added')).toBe(copy.grab.powerAdded(4));
    expect(label('grab-line-powered-2')).toContain('1/2 cup plain Greek yogurt');
    expect(text()).not.toContain('1/2 cup sour cream');
    expect(label('grab-calories')).toBe(copy.grab.calories(390));
    expect(text()).toContain(copy.grab.powerUpStep('Use Greek yogurt in the crema.'));
    await press('grab-up-1');
    expect(label('grab-protein')).toBe('47g');
    expect(label('grab-line-powered-3')).toContain('1/2 lb more chicken thighs');
    await press('grab-up-0');
    expect(label('grab-protein')).toBe('43g');
    expect(text()).toContain('1/2 cup sour cream');
  });

  it('saves to the Cookbook with the creator and power-ups, with a heart burst', async () => {
    await open();
    await grab();
    await press('grab-up-0');
    await press('grab-save');
    const put = ops('cookbook_put');
    expect(put).toHaveLength(1);
    expect(put[0]).toMatchObject({
      entry: {
        slug: expect.any(String),
        saved: true,
        recipe: {
          name: 'Crispy chicken tacos',
          proteinG: 35,
          calories: 390,
          servings: 4,
          source: { site: 'tiktok', url: TIKTOK, author: 'Chef Maya' },
        },
      },
    });
    expect(put[0]).toMatchObject({ entry: { recipe: { ingredients: expect.arrayContaining(['1/2 cup plain Greek yogurt']) } } });
    expect(screen.getByTestId('grab-saved')).toBeTruthy();
    expect(text()).toContain(copy.grab.savedLine(1));
    expect(screen.queryByTestId('grab-save')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(track).toHaveBeenCalledWith('recipe_link_saved', { site: 'tiktok', powerUps: 1 });
    await press('grab-open-cookbook');
    expect(router.push).toHaveBeenCalledWith('/cookbook');
  });

  it('Cook it opens Chef mode with the power-up steps first, and making it logs a serving', async () => {
    await open();
    await grab();
    await press('grab-up-1');
    await press('grab-cook');
    expect(router.push).toHaveBeenCalledWith('/cook');
    const session = chefSessionStore.get();
    expect(session?.homeAfter).toBe(true);
    expect(session?.recipe).toMatchObject({ name: 'Crispy chicken tacos', proteinG: 43, calories: 490, servings: 4, source: { site: 'tiktok' } });
    expect(session?.recipe.steps[0]).toBe(copy.grab.powerUpStep('Sear the extra chicken with the rest.'));
    expect(session?.recipe.steps).toHaveLength(5);
    expect(loggedMeals()).toHaveLength(0);
    await act(async () => session?.onMade());
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Crispy chicken tacos', servings: 1, proteinGPerServing: 43, caloriesPerServing: 490, source: 'idea', isEstimate: true })]);
    expect(track).toHaveBeenCalledWith('recipe_link_cooked', { site: 'tiktok', powerUps: 1 });
  });

  it('puts the ingredients on the shopping list, or logs a serving made already', async () => {
    await open();
    await grab();
    await press('grab-shop');
    expect(shoppingStore.get().items.map((i) => [i.text, i.dish])).toEqual([
      ['1 lb chicken thighs', 'Crispy chicken tacos'],
      ['8 corn tortillas', 'Crispy chicken tacos'],
      ['1/2 cup sour cream', 'Crispy chicken tacos'],
    ]);
    expect(label('grab-shopped')).toContain(copy.shopping.added(3));
    await press('grab-log');
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Crispy chicken tacos', proteinGPerServing: 31, caloriesPerServing: 410 })]);
    expect(router.replace).toHaveBeenCalledWith('/home');
  });

  it("a link that won't open asks for its caption, and sends both, the link as the credit", async () => {
    await open();
    invoke.mockResolvedValueOnce({ data: { status: 'unreadable', site: 'instagram' }, error: null });
    await fireEvent.changeText(screen.getByTestId('grab-input'), INSTAGRAM);
    await press('grab-go');
    expect(label('grab-problem')).toBe(copy.grab.unreadableTitle);
    expect(label('grab-problem-line')).toBe(copy.grab.unreadable('Instagram'));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('grab-paste-caption');
    expect(screen.getByTestId('grab-text')).toBeTruthy();
    expect(screen.getByTestId('grab-go').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.changeText(screen.getByTestId('grab-text'), CAPTION);
    invoke.mockResolvedValueOnce(ok({ source: { site: 'instagram', url: INSTAGRAM, author: null } }));
    await press('grab-go');
    expect(invoke).toHaveBeenLastCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', url: INSTAGRAM, text: CAPTION } });
    await gotIt();
    expect(label('grab-source')).toBe('From Instagram');
    expect(track).toHaveBeenCalledWith('recipe_link_read', expect.objectContaining({ status: 'ok', via: 'both', site: 'instagram' }));
  });

  it('words alone work too, from "No link?"', async () => {
    await open();
    await press('grab-text-instead');
    await fireEvent.changeText(screen.getByTestId('grab-text'), CAPTION);
    invoke.mockResolvedValueOnce(ok({ source: null, found: 'dish' }));
    await press('grab-go');
    expect(invoke).toHaveBeenLastCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', text: CAPTION } });
    await gotIt();
    expect(screen.queryByTestId('grab-source')).toBeNull();
    expect(label('grab-note')).toBe(copy.grab.builtFromDish);
    await press('grab-again');
    await press('grab-text-instead');
    await press('grab-link-instead');
    expect(screen.getByTestId('grab-input')).toBeTruthy();
  });

  it("says when there's no recipe, when it's the limit, and tries again after a miss", async () => {
    await open();
    invoke.mockResolvedValueOnce({ data: { status: 'not_food' }, error: null });
    await fireEvent.changeText(screen.getByTestId('grab-input'), 'https://news.site.com/story');
    await press('grab-go');
    expect(label('grab-problem')).toBe(copy.grab.notFoodTitle);
    await press('grab-another');
    expect(screen.getByTestId('grab-input')).toBeTruthy();

    invoke.mockResolvedValueOnce({ data: { status: 'limit', scope: 'user_daily' }, error: null });
    await fireEvent.changeText(screen.getByTestId('grab-input'), TIKTOK);
    await press('grab-go');
    expect(label('grab-problem')).toBe(copy.grab.limitTitle);
    expect(label('grab-problem-line')).toBe(copy.grab.limit);
    await press('grab-another');

    invoke.mockRejectedValueOnce(new Error('offline'));
    await fireEvent.changeText(screen.getByTestId('grab-input'), TIKTOK);
    await press('grab-go');
    expect(label('grab-problem')).toBe(copy.grab.failedTitle);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    // Never a dead end: the built-in ideas are one tap away.
    await press('grab-to-ideas');
    expect(router.replace).toHaveBeenCalledWith('/ideas');
    invoke.mockResolvedValueOnce(ok());
    await press('grab-retry');
    expect(invoke).toHaveBeenLastCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', url: TIKTOK } });
    await gotIt();
    expect(label('grab-name')).toBe('Crispy chicken tacos');
  });

  it("guests past their reads are asked to sign up; past the limit, a page's own recipe still comes through", async () => {
    await open();
    invoke.mockResolvedValueOnce({ data: { status: 'limit', scope: 'guest_lifetime' }, error: null });
    await fireEvent.changeText(screen.getByTestId('grab-input'), TIKTOK);
    await press('grab-go');
    expect(label('grab-problem-line')).toBe(copy.grab.guestLimit);
    await press('grab-another');
    await grab('https://samcooks.com/tacos', ok({ via: 'page', powerUps: [], hook: null, source: { site: 'web', url: 'https://samcooks.com/tacos', author: 'Sam Cooks' } }, { limit: 'user_daily' }));
    expect(label('grab-note')).toBe(copy.grab.limitPage);
    expect(label('grab-source')).toBe('From Sam Cooks on samcooks.com');
    expect(text()).not.toContain(copy.grab.powerTitle);
  });

  it('shows the heads-up for their eating style, and hides calories when they only see protein', async () => {
    await open({ from: 'cookbook' }, { ...sam, calorieView: 'protein_only' });
    await grab(TIKTOK, ok({ headsUp: 'Has dairy in the crema. The first power-up swaps it.' }));
    expect(label('grab-heads-up')).toContain('Has dairy in the crema.');
    expect(screen.queryByTestId('grab-calories')).toBeNull();
    expect(text()).not.toMatch(/\bcal\b|calories/i);
  });

  it('a share from another app is read straight away, its caption going with the link', async () => {
    (Sharing.getSharedPayloads as jest.Mock).mockReturnValueOnce([
      { shareType: 'text', value: CAPTION },
      { shareType: 'url', value: INSTAGRAM },
    ]);
    invoke.mockResolvedValueOnce(ok());
    await open({ from: 'share', at: '101' });
    expect(Sharing.clearSharedPayloads).toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', url: INSTAGRAM, text: `${INSTAGRAM}\n${CAPTION}` } });
    expect(track).toHaveBeenCalledWith('recipe_link_opened', { from: 'share' });
    await gotIt();
    expect(label('grab-name')).toBe('Crispy chicken tacos');
  });

  it('a share of just a link sends the link, and a share with nothing in it says so', async () => {
    (Sharing.getSharedPayloads as jest.Mock).mockReturnValueOnce([{ shareType: 'url', value: 'https://youtu.be/abc123' }]);
    await open({ from: 'share', at: '102' });
    expect(invoke).toHaveBeenCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', url: 'https://youtu.be/abc123' } });
    screen.unmount();
    invoke.mockClear();
    (Sharing.getSharedPayloads as jest.Mock).mockReturnValueOnce([{ shareType: 'image', value: 'file:///photo.jpg' }]);
    await open({ from: 'share', at: '103' });
    expect(invoke).not.toHaveBeenCalled();
    expect(label('grab-notice')).toBe(copy.grab.sharedNothing);
    expect(screen.getByTestId('grab-input')).toBeTruthy();
  });

  it('waits for the profile before grabbing a share, and never grabs for someone with no profile', async () => {
    (Sharing.getSharedPayloads as jest.Mock).mockReturnValue([{ shareType: 'url', value: TIKTOK }]);
    params.useLocalSearchParams.mockReturnValue({ from: 'share', at: '104' });
    profileStore.set(null);
    await render(<GrabScreen />);
    await settle();
    expect(invoke).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalledWith('recipe_link_opened', expect.anything());
    // The profile loads: the share (read once) is grabbed then.
    invoke.mockResolvedValueOnce(ok());
    await act(async () => {
      await cacheProfile(sam);
    });
    await settle();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', url: TIKTOK } });
    expect(Sharing.getSharedPayloads).toHaveBeenCalledTimes(1);
    (Sharing.getSharedPayloads as jest.Mock).mockReturnValue([]);
  });

  it("the coach's button opens with the link and grabs it; a private link just opens the paste screen", async () => {
    invoke.mockResolvedValueOnce(ok());
    await open({ from: 'coach', url: TIKTOK });
    expect(track).toHaveBeenCalledWith('recipe_link_opened', { from: 'coach' });
    expect(invoke).toHaveBeenCalledWith('recipe-link', { timeout: expect.any(Number), body: { tz: 'America/Chicago', lang: 'en', url: TIKTOK } });
    screen.unmount();
    invoke.mockClear();
    await open({ from: 'coach', url: 'http://localhost/x' });
    expect(invoke).not.toHaveBeenCalled();
    expect(screen.getByTestId('grab-input')).toBeTruthy();
  });
});
