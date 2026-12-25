// Menu Scan, from the camera to the meal on today: one to three pages, everything
// that can go wrong, three picks that follow the day, and logging a dish. The
// picks themselves are tested in tests/core/menuScan.test.ts, and the server's
// part in tests/edge/menuScan.test.ts.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MenuDish } from '@core/menuScan.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { clearCalm, setNumbersOff } from '@/calm/calm.ts';
import { copy } from '@/copy/en-US.ts';
import { resetLanguageForTests } from '@/copy/language.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { todayState } from '@/home/today.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { preparePhoto } from '@/log/api.ts';
import { MENU_UPLOAD } from '@/log/resize.ts';
import { deleteMeal, editServings } from '@/meals/mealActions.ts';
import { clearLastMenu, lastMenuStore, loadLastMenu } from '@/menu/menuScan.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { dropPhoto } from '@/photos/mealPhotos.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { LogFoodScreen } from '@/screens/log/LogFoodScreen.tsx';
import { MenuScreen } from '@/screens/menu/MenuScreen.tsx';
import { deleteAccount } from '@/settings/account.ts';
import { duration } from '@/theme/tokens.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

const mockCamera = { granted: true, breaks: false };
jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  let shot = 0;
  const CameraView = React.forwardRef(function CameraView(props: Record<string, unknown>, ref: unknown) {
    React.useImperativeHandle(ref, () => ({
      takePictureAsync: async () => {
        if (mockCamera.breaks) throw new Error('no picture');
        return { uri: `file:///shot-${(shot += 1)}.jpg`, width: 3024, height: 4032 };
      },
    }));
    const ready = React.useEffectEvent(() => (props.onCameraReady as (() => void) | undefined)?.());
    React.useEffect(() => {
      ready();
    }, []);
    return React.createElement(View, { testID: 'camera' });
  });
  return { CameraView, useCameraPermissions: () => [{ granted: mockCamera.granted, canAskAgain: true }, jest.fn()] };
});
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })) }));
jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn();
  return { getSupabase: () => ({ rpc, functions: { invoke }, auth: { signOut: jest.fn(async () => ({ error: null })) } }) };
});
jest.mock('@/log/api.ts', () => {
  let made = 0;
  return { searchFoods: jest.fn(), scanPhoto: jest.fn(), lookupBarcode: jest.fn(), preparePhoto: jest.fn(async () => ({ base64: `/9j/page-${(made += 1)}`, uri: `file:///small-${made}.jpg` })) };
});
jest.mock('@/photos/mealPhotos.ts', () => ({ ...jest.requireActual('@/photos/mealPhotos.ts'), dropPhoto: jest.fn() }));
jest.mock('@/report/makeReport', () => ({ reportMaker: { kind: 'file', make: jest.fn(), share: jest.fn(), print: jest.fn(), forget: jest.fn() } }));
jest.mock('@/lib/haptics.ts', () => ({ ...jest.requireActual('@/lib/haptics.ts'), playHaptic: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const params = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
const sam: Profile = { ...profile, displayName: 'Sam' };
const BANNED = /\b(left|remaining|budgets?|goals?|skipp?ed|ate less|eating less|guilt|cheat|bad food|safe|healthy|allergen.free|under your max)\b/i;
const BANNED_ES = /\b(te quedan?|quedan|restantes?|presupuestos?|metas?|comer menos|culpa|trampa|segur[oa]s?|saludables?|sin alérgenos)\b/i;

const dish = (name: string, protein: [number, number], calories: [number, number], over: Partial<MenuDish> = {}): MenuDish => ({
  name,
  section: 'Mains',
  type: 'main',
  protein_low: protein[0],
  protein_high: protein[1],
  cal_low: calories[0],
  cal_high: calories[1],
  confidence: 'high',
  page: 1,
  ...over,
});
const CHICKEN = dish('Grilled chicken plate', [44, 52], [560, 680], { original_name: 'Pollo a la plancha', printed_calories: 610 });
const STEAK = dish('Steak with onions', [46, 56], [640, 820]);
const SALMON = dish('Grilled salmon', [38, 46], [540, 700], { contains: ['fish'] });
const TACOS = dish('Potato tacos', [10, 15], [520, 680], { section: 'Tacos' });
const TEA = dish('Iced tea', [0, 0], [90, 140], { section: 'Drinks', type: 'drink' });
const CAKE = dish('Milk cake', [7, 10], [380, 500], { section: 'Sweet things', type: 'dessert', confidence: 'low' });
const DISHES = [TACOS, CHICKEN, STEAK, SALMON, TEA, CAKE];
const read = (dishes = DISHES, pages: string[] = ['ok']) => ({ data: { status: 'ok', pages, dishes }, error: null });
const says = (status: string, more = {}) => ({ data: { status, ...more }, error: null });

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ').replaceAll('\u00a0', ' ');
const within = (testID: string) => allText(screen.getByTestId(testID)).join(' | ').replaceAll('\u00a0', ' ');
const logged = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));
const body = (n = 0) => invoke.mock.calls[n][1].body as { pages: string[]; tags: boolean; lang: string };
const events = () => (track as jest.Mock).mock.calls.filter(([name]) => String(name).startsWith('menu_'));

async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await settle();
}

async function open(who: Profile = sam, p: Record<string, string> = {}) {
  params.useLocalSearchParams.mockReturnValue(p);
  await cacheProfile(who);
  await render(<MenuScreen />);
  await settle();
}

/** One page photographed and read. */
async function scan(who?: Profile) {
  await open(who);
  await press('menu-shoot');
  await press('menu-read');
}

const eaten = (calories: number, protein: number, over = {}) => meal({ caloriesPerServing: calories, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: '2026-12-07T15:00:00.000Z', ...over });
const day = (meals: ReturnType<typeof meal>[]) =>
  homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'), recentFrom: '2026-11-01T18:00:00.000Z', recentMeals: meals }, status: 'ready', loads: 1 });

beforeEach(async () => {
  jest.clearAllMocks();
  // Monday 2026-12-07, noon in Chicago.
  jest.useFakeTimers({
    now: new Date('2026-12-07T18:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'],
  });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  await clearLastMenu(null, { erase: false });
  await clearCalm(null, { erase: false });
  mockCamera.granted = true;
  mockCamera.breaks = false;
  invoke.mockResolvedValue(read());
  day([eaten(500, 30)]);
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  params.useLocalSearchParams.mockReturnValue({});
});

describe('taking the pages', () => {
  it('is on the camera in Log food, beside the meal photo', async () => {
    await cacheProfile(sam);
    await render(<LogFoodScreen />);
    await settle();
    expect(within('log-what')).toContain('Scan a menu');
    expect(screen.getByTestId('log-what-meal').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('snap')).toBeTruthy();
    await press('log-what-menu');
    expect(screen.queryByTestId('snap')).toBeNull();
    await press('menu-shoot');
    expect(screen.queryByTestId('log-what')).toBeNull();
    await press('menu-read');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/menu', params: { show: 'new' } });
  });

  it("isn't offered when logging an earlier day: a menu is for today", async () => {
    params.useLocalSearchParams.mockReturnValue({ day: '2026-12-06', mode: 'photo' });
    await cacheProfile(sam);
    await render(<LogFoodScreen />);
    await settle();
    expect(screen.getByTestId('snap')).toBeTruthy();
    expect(screen.queryByTestId('log-what')).toBeNull();
  });

  it('takes up to three pages, made smaller, and reads them as one scan', async () => {
    await open();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('menu-shoot');
    expect(invoke).not.toHaveBeenCalled();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('menu-add-page');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('menu-shoot');
    await press('menu-add-page');
    await press('menu-shoot');
    expect(screen.getByTestId('menu-page-3')).toBeTruthy();
    expect(screen.queryByTestId('menu-add-page')).toBeNull();
    expect((preparePhoto as jest.Mock).mock.calls.every(([, , , upload]) => upload === MENU_UPLOAD)).toBe(true);
    await press('menu-read');
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls[0][0]).toBe('menu-scan');
    expect(body().pages).toHaveLength(3);
    expect(events()[0]).toEqual(['menu_scan_started', { pages: 3 }]);
  });

  it('takes several at once from the phone, and no more than fit', async () => {
    const asset = (n: number) => ({ uri: `file:///library-${n}.jpg`, width: 3000, height: 4000 });
    (launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({ canceled: false, assets: [1, 2, 3, 4].map(asset) });
    await open();
    await press('menu-shoot-library');
    expect(launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsMultipleSelection: true, selectionLimit: 3 }));
    expect(screen.getByTestId('menu-page-3')).toBeTruthy();
    await press('menu-page-2-out');
    expect(screen.queryByTestId('menu-page-3')).toBeNull();
    await press('menu-read');
    expect(body().pages).toHaveLength(2);
  });

  it('works from the library without leave to use the camera, all the way through', async () => {
    mockCamera.granted = false;
    let answer: (value: unknown) => void = () => {};
    invoke.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    (launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///library.jpg', width: 3000, height: 4000 }] });
    await open();
    expect(screen.getByTestId('camera-gate')).toBeTruthy();
    await press('camera-gate-library');
    await press('menu-read');
    expect(screen.queryByTestId('camera-gate')).toBeNull();
    expect(text()).toContain('Reading the menu');
    await act(async () => answer(read()));
    await settle();
    expect(screen.getByTestId('menu-picks')).toBeTruthy();
  });

  it('keeps the photos only until the menu is read, or the person goes', async () => {
    const dropped = () => (dropPhoto as jest.Mock).mock.calls.map(([p]) => p.uri);
    await scan();
    // The full-size picture, then the small one that was sent.
    expect(dropped()).toEqual([expect.stringMatching(/shot-/), expect.stringMatching(/small-/)]);
    expect(await AsyncStorage.getItem('net-ai/menu-scan/v1/user-1')).not.toMatch(/9j|jpg|base64/);
    await press('menu-another');
    await press('menu-shoot');
    (dropPhoto as jest.Mock).mockClear();
    await screen.unmount();
    expect(dropped()).toEqual([expect.stringMatching(/small-/)]);
  });

  it('stops when asked, and an answer that comes late waits as the last menu', async () => {
    let answer: (value: unknown) => void = () => {};
    invoke.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await open();
    await press('menu-shoot');
    await press('menu-read');
    await press('menu-stop');
    expect(screen.getByTestId('menu-page-1')).toBeTruthy();
    await act(async () => answer(read()));
    await settle();
    expect(screen.queryByTestId('menu-picks')).toBeNull();
    await press('menu-page-1-out');
    expect(within('menu-last')).toContain('6 dishes');
    await press('menu-last');
    expect(screen.getByTestId('menu-picks')).toBeTruthy();
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});

describe('when things go wrong', () => {
  it('not a menu: says so, and offers another photo', async () => {
    invoke.mockResolvedValue(says('not_menu'));
    await scan();
    expect(text()).toContain("That doesn't look like a menu. Try another photo.");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(events()[1]).toEqual(['menu_scan_failed', { pages: 1, reason: 'not_menu' }]);
    await press('menu-not-menu-go');
    expect(screen.getByTestId('menu-shoot')).toBeTruthy();
    expect(dropPhoto).toHaveBeenCalledTimes(2);
  });

  it('blurry or dark: says so, and offers a retake', async () => {
    invoke.mockResolvedValue(says('unreadable'));
    await scan();
    expect(text()).toContain('too blurry or dark');
    expect(text()).toContain("didn't use up a scan");
    await press('menu-unreadable-go');
    expect(screen.getByTestId('menu-shoot')).toBeTruthy();
  });

  it.each([
    ['offline', () => Promise.reject(new Error('Network request failed'))],
    ['timed out', () => Promise.resolve({ data: null, error: { name: 'FunctionsFetchError' } })],
    ['an answer that is not a menu', () => Promise.resolve({ data: { status: 'ok', pages: ['ok'], dishes: [{ name: 'Soup' }] }, error: null })],
  ])('%s: keeps the photos and tries again with them', async (_, answer) => {
    invoke.mockImplementationOnce(answer);
    await open();
    await press('menu-shoot');
    (dropPhoto as jest.Mock).mockClear();
    await press('menu-read');
    expect(screen.getByTestId('menu-failed')).toBeTruthy();
    expect(screen.getByTestId('menu-page-1')).toBeTruthy();
    expect(dropPhoto).not.toHaveBeenCalled();
    await press('menu-failed-go');
    expect(body(1).pages).toEqual(body(0).pages);
    expect(screen.getByTestId('menu-picks')).toBeTruthy();
  });

  it('some pages unreadable: shows what worked and names the page', async () => {
    invoke.mockResolvedValue(read(DISHES, ['ok', 'unreadable', 'failed']));
    await scan();
    expect(screen.getByTestId('menu-picks')).toBeTruthy();
    expect(within('menu-bad-page-2')).toBe("Page 2 was too blurry or dark to read, so its dishes aren't here.");
    expect(within('menu-bad-page-3')).toBe("Page 3 didn't load, so its dishes aren't here.");
    expect(screen.queryByTestId('menu-bad-page-1')).toBeNull();
  });

  it("the day's limit: the usual words, and search still works", async () => {
    invoke.mockResolvedValue(says('limit', { scope: 'daily' }));
    await scan();
    expect(within('menu-limit')).toBe(copy.ai.dailyLimit);
    expect(screen.queryByTestId('menu-sign-up')).toBeNull();
    await press('menu-search');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/log', params: { mode: 'search' } });
  });

  it("a guest's limit offers an account", async () => {
    sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: true });
    invoke.mockResolvedValue(says('limit', { scope: 'guest_lifetime' }));
    await scan();
    await press('menu-sign-up');
    expect(router.push).toHaveBeenCalledWith('/sign-in');
  });

  it("a photo the phone can't take or open", async () => {
    mockCamera.breaks = true;
    await open();
    await press('menu-shoot');
    expect(screen.getByTestId('menu-broken')).toBeTruthy();
    mockCamera.breaks = false;
    await press('menu-broken-go');
    (preparePhoto as jest.Mock).mockRejectedValueOnce(new Error('not an image'));
    await press('menu-shoot');
    expect(screen.getByTestId('menu-broken')).toBeTruthy();
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe('three for today', () => {
  it('leads with the most protein, one gold button, and reasons made of real numbers', async () => {
    await scan();
    expect(text()).toContain('82g protein to go today.');
    expect(within('menu-pick-0')).toContain('Best match');
    expect(within('menu-pick-0')).toContain('Steak with onions');
    expect(within('menu-pick-0')).toContain('Adds about 51g protein');
    expect(within('menu-pick-0')).toContain('46 to 56g');
    expect(within('menu-pick-0')).toContain('640 to 820');
    expect(within('menu-pick-1')).toContain('Grilled chicken plate');
    expect(within('menu-pick-1')).toContain('Pollo a la plancha');
    // The menu's own number, said to be the menu's. The protein is still an estimate.
    expect(within('menu-pick-1')).toContain('610');
    expect(within('menu-pick-1')).toContain('From the menu');
    expect(within('menu-pick-1')).toContain('Estimate');
    expect(within('menu-pick-2')).toContain('Grilled salmon');
    expect(screen.getAllByTestId('menu-best')).toHaveLength(1);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(within('menu-allergens')).toBe('Estimates only. Ask the restaurant about allergens.');
    expect(text()).not.toMatch(BANNED);
  });

  it("over today's max is said plainly, in the same quiet words as everything else", async () => {
    day([eaten(1500, 60)]);
    await scan();
    expect(screen.getAllByTestId('menu-over')).toHaveLength(3);
    expect(within('menu-pick-0')).toContain("Goes over today's max");
    expect(text()).not.toMatch(BANNED);
  });

  it('with the protein already in, it says so and still picks three', async () => {
    day([eaten(700, 150)]);
    await scan();
    expect(text()).toContain("Today's protein is already in");
    expect(screen.getByTestId('menu-pick-2')).toBeTruthy();
  });

  it('nothing to suggest is not a dead end: the whole menu is there', async () => {
    invoke.mockResolvedValue(read([TEA]));
    await scan();
    expect(screen.queryByTestId('menu-picks')).toBeNull();
    expect(text()).toContain('Every dish is below');
    expect(screen.getByTestId('menu-dish-Iced tea')).toBeTruthy();
  });

  it('asks what is in the dishes only for someone who eats a certain way, and keeps those out of the three', async () => {
    invoke.mockResolvedValue(read([SALMON, { ...STEAK, contains: ['beef'] }, TACOS]));
    await scan({ ...sam, diet: 'vegetarian' });
    expect(body().tags).toBe(true);
    expect(within('menu-picks')).not.toMatch(/Steak|salmon/);
    expect(within('menu-suits')).toBe("Dishes that clearly don't fit how you eat are only in the full menu.");
    expect(screen.getByTestId('menu-dish-Steak with onions')).toBeTruthy();
    await screen.unmount();
    invoke.mockClear();
    await scan();
    expect(body().tags).toBe(false);
    expect(screen.queryByTestId('menu-suits')).toBeNull();
  });

  it('while pregnant, raw fish stays out of the three, and it says what to ask for', async () => {
    invoke.mockResolvedValue(read([dish('Salmon tartare', [40, 48], [320, 420], { contains: ['fish', 'raw'] }), STEAK]));
    await scan({ ...sam, goal: 'maintain', pregnantOrBreastfeeding: true });
    expect(within('menu-picks')).not.toContain('tartare');
    expect(within('menu-suits')).toContain('Ask for meat and eggs cooked through');
    expect(screen.getByTestId('menu-dish-Salmon tartare')).toBeTruthy();
    expect(text()).not.toMatch(BANNED);
  });

  it('with Numbers off there are no calories and nothing about how much the day needs', async () => {
    day([eaten(1500, 60)]);
    await setNumbersOff(true, 'settings');
    await scan();
    expect(screen.queryByTestId('menu-calories')).toBeNull();
    expect(text()).not.toMatch(/\bcal\b|calories|to go|max|still need/i);
    await press('menu-log-this');
    expect(text()).not.toMatch(/\bcal\b|calories|max/i);
  });

  it('someone who hides calories does not see them here either', async () => {
    await scan({ ...sam, calorieView: 'protein_only' });
    expect(screen.queryByTestId('menu-calories')).toBeNull();
    expect(screen.queryByTestId('menu-over')).toBeNull();
    expect(text()).not.toMatch(/\bcal\b|calories/i);
  });

  it('says it all in Spanish, with none of the banned words', async () => {
    resetLanguageForTests('es');
    try {
      await scan();
      expect(body().lang).toBe('es');
      expect(text()).toContain('Elegidos para hoy');
      expect(text()).toContain('Suma unos 51g de proteína');
      expect(text()).not.toMatch(BANNED_ES);
    } finally {
      resetLanguageForTests('auto');
    }
  });
});

describe('the cards turning over', () => {
  const later = async (ms: number) => {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });
  };
  const turned = () => [0, 1, 2].filter((i) => screen.queryByTestId(`menu-pick-${i}`) && allText(screen.getByTestId(`menu-pick-${i}`)).some((t) => /Adds about/.test(t))).length;

  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date('2026-12-07T18:00:00Z') });
    await setReduceMotion(false);
    lastMenuStore.set({ userId: 'user-1', menu: { day: '2026-12-07', pages: ['ok'], dishes: DISHES } });
    params.useLocalSearchParams.mockReturnValue({ show: 'new' });
    await cacheProfile(sam);
  });
  afterEach(() => setReduceMotion(true));

  it('one at a time, each with a light tap, and then the full menu', async () => {
    await render(<MenuScreen />);
    await later(0);
    const seen = [turned()];
    for (let i = 0; i < 3; i++) {
      await later(i === 0 ? duration.clueWait + duration.clueTurn / 2 : duration.menuNext);
      seen.push(turned());
    }
    expect(seen).toEqual([0, 1, 2, 3]);
    expect((playHaptic as jest.Mock).mock.calls.filter(([kind]) => kind === 'cardFlip')).toHaveLength(3);
    await later(duration.menuRest);
    expect(screen.getByTestId('menu-full')).toBeTruthy();
  });

  it('counts the protein up first, then the calories', async () => {
    await render(<MenuScreen />);
    await later(0);
    await later(duration.clueWait + duration.clueTurn / 2);
    await later(duration.countUp / 2);
    const card = within('menu-pick-0');
    expect(card).not.toContain('46 to 56g');
    expect(card).toMatch(/\d+ to \d+g/);
    await later(duration.countUp / 2);
    expect(within('menu-pick-0')).toContain('46 to 56g');
    expect(within('menu-pick-0')).not.toContain('640 to 820');
    await later(duration.countUp * 2);
    expect(within('menu-pick-0')).toContain('640 to 820');
  });

  it('with Reduce Motion everything is simply there', async () => {
    await setReduceMotion(true);
    await render(<MenuScreen />);
    await later(0);
    expect(turned()).toBe(3);
    expect(screen.getByTestId('menu-full')).toBeTruthy();
  });

  it("the last menu opens as it was, without turning over again", async () => {
    params.useLocalSearchParams.mockReturnValue({ show: 'last' });
    await render(<MenuScreen />);
    await later(0);
    expect(turned()).toBe(3);
  });
});

describe('the full menu', () => {
  it('has every dish under its own heading, drinks too, and a search that takes the screen', async () => {
    await scan();
    const names = within('menu-full');
    for (const d of DISHES) expect(names).toContain(d.name);
    for (const heading of ['Tacos', 'Mains', 'Drinks', 'Sweet things']) expect(names).toContain(heading);
    expect(within('menu-dish-Milk cake')).toContain('Hard to read, so check it');
    expect(within('menu-dish-Grilled chicken plate')).toContain('Calories from the menu, protein estimate');
    await fireEvent(screen.getByTestId('menu-find'), 'focus');
    await fireEvent.changeText(screen.getByTestId('menu-find'), 'plancha');
    await settle();
    expect(screen.queryByTestId('menu-picks')).toBeNull();
    expect(screen.getByTestId('menu-dish-Grilled chicken plate')).toBeTruthy();
    expect(screen.queryByTestId('menu-dish-Iced tea')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('menu-find'), 'lasagna');
    await settle();
    expect(within('menu-none')).toBe('No dish like that on this menu.');
    await press('menu-back-to-picks');
    expect(screen.getByTestId('menu-picks')).toBeTruthy();
    expect(screen.getByTestId('menu-dish-Iced tea')).toBeTruthy();
  });
});

describe('logging a dish', () => {
  it('from the photo to today in three taps after the scan, saved as "menu"', async () => {
    await scan();
    await press('menu-log-this');
    await press('confirm-half');
    await press('log-it');
    expect(logged()).toHaveLength(1);
    expect(logged()[0]).toMatchObject({ foodName: 'Steak with onions', portion: '1 order', servings: 0.5, caloriesPerServing: 730, proteinGPerServing: 51, source: 'menu', isEstimate: true });
    expect(events().at(-1)).toEqual(['menu_dish_logged', { from: 'top3' }]);
    expect(router.dismissTo).toHaveBeenCalledWith('/home');
  });

  it('asks half, whole, or another amount, and warns about allergens there too', async () => {
    await scan();
    await press('menu-dish-Grilled chicken plate');
    expect(within('confirm-printed-name')).toBe('Pollo a la plancha');
    expect(text()).toContain('Calories from the menu. The protein is an estimate.');
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('610 cal, 48g protein');
    expect(screen.getByTestId('confirm-whole').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.queryByTestId('confirm-servings-2')).toBeNull();
    await press('confirm-other');
    await press('confirm-servings-2');
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('1,220 cal, 96g protein');
    expect(screen.getByTestId('menu-allergens')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('log-it');
    expect(logged()[0]).toMatchObject({ caloriesPerServing: 610, servings: 2 });
    expect(events().at(-1)).toEqual(['menu_dish_logged', { from: 'list' }]);
  });

  it('works out the three again after each dish, and marks what was logged', async () => {
    await scan();
    await press('menu-log-this');
    await press('log-it');
    await screen.unmount();
    await open(sam, { show: 'last' });
    expect(text()).toContain('31g protein to go today.');
    expect(within('menu-picks')).not.toContain('Steak with onions');
    expect(within('menu-pick-0')).toContain('About 48g protein, all you still need today');
    expect(within('menu-dish-Steak with onions')).toContain('Logged today');
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('counts for today and the streak, and an edit or a delete takes it back', async () => {
    day([]);
    const now = () => todayState(sam, homeDataStore.get().server, outbox.ops(), 'America/Chicago');
    expect(now().streak.current).toBe(0);
    await scan();
    await press('menu-log-this');
    await press('log-it');
    expect(now().today.proteinG).toBe(51);
    expect(now().streak.current).toBe(1);
    await act(async () => editServings(logged()[0].id, 0.5));
    expect(Math.round(now().today.calories)).toBe(365);
    await act(async () => deleteMeal(logged()[0].id));
    expect(now().today.proteinG).toBe(0);
    expect(now().streak.current).toBe(0);
  });

  it('no dish name and no photo ever goes into a usage event', async () => {
    await scan();
    await press('menu-dish-Iced tea');
    await press('log-it');
    expect(events().map(([name]) => name)).toEqual(['menu_scan_started', 'menu_scan_succeeded', 'menu_dish_logged']);
    expect(events()[1][1]).toEqual({ pages: 1, dishes: 6, ms: expect.any(Number) });
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/tea|steak|chicken|9j|jpg/i);
  });
});

describe('the last menu', () => {
  it('is still there after the app was closed, until the day ends at 2am', async () => {
    await scan();
    await screen.unmount();
    const reopen = async (now: string) => {
      jest.setSystemTime(new Date(now));
      await clearLastMenu(null, { erase: false });
      await loadLastMenu();
      return lastMenuStore.get().menu;
    };
    // 1:30 in the morning in Chicago is still the same day.
    expect((await reopen('2026-12-08T07:30:00Z'))?.dishes).toHaveLength(6);
    expect(await reopen('2026-12-08T08:05:00Z')).toBeNull();
    expect(await AsyncStorage.getItem('net-ai/menu-scan/v1/user-1')).toBeNull();
  });

  it("belongs to the account, and is erased with it", async () => {
    await scan();
    expect(await AsyncStorage.getItem('net-ai/menu-scan/v1/user-1')).toContain('Iced tea');
    invoke.mockResolvedValue({ data: { status: 'deleted' }, error: null });
    await act(async () => {
      expect(await deleteAccount()).toBe('deleted');
    });
    expect(await AsyncStorage.getItem('net-ai/menu-scan/v1/user-1')).toBeNull();
    expect(lastMenuStore.get().menu).toBeNull();
  });

  it('asked for but gone: the camera, not an empty screen', async () => {
    bootStore.set({ ...bootStore.get(), ready: true });
    await open(sam, { show: 'last' });
    expect(screen.getByTestId('menu-shoot')).toBeTruthy();
  });
});
