import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { CUISINES } from '@core/eatingOut.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { copy } from '@/copy/en-US.ts';
import { clearSpots, saveSpot, spotsStore } from '@/eatingOut/spots.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { preparePhoto } from '@/log/api.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { EatingOutScreen } from '@/screens/eatingOut/EatingOutScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  const CameraView = React.forwardRef(function CameraView(props: Record<string, unknown>, ref: unknown) {
    React.useImperativeHandle(ref, () => ({
      takePictureAsync: async () => ({ uri: 'file:///menu.jpg', width: 4032, height: 3024 }),
    }));
    const ready = React.useEffectEvent(() => (props.onCameraReady as (() => void) | undefined)?.());
    React.useEffect(() => {
      ready();
    }, []);
    return React.createElement(View, { testID: 'camera' });
  });
  return { CameraView, useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()] };
});
jest.mock('@/log/api.ts', () => ({ preparePhoto: jest.fn(async () => ({ base64: '/9j/menu', uri: 'file:///menu-small.jpg' })) }));
jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn(async () => ({ data: { status: 'fallback' }, error: null }));
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const params = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
const sam: Profile = { ...profile, displayName: 'Sam' };
const text = () => allText(screen.toJSON()).join(' | ');
const label = (testID: string) => allText(screen.getByTestId(testID)).filter((t) => /[\p{L}\p{N}]/u.test(t)).join(' ');
const BANNED = /\b(left|remaining|budgets?|goals?|skipp?ed|ate less|eating less|guilt.?free|cheat|bad food)\b/i;
let outbox: Outbox;
const loggedMeals = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));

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

async function open(p: Record<string, string> = { from: 'quick' }, who: Profile = sam) {
  params.useLocalSearchParams.mockReturnValue(p);
  await cacheProfile(who);
  await render(<EatingOutScreen />);
  await settle();
}

async function typePlace(place: string) {
  await fireEvent.changeText(screen.getByTestId('out-input'), place);
  await press('out-go');
}

/** Claude's answer for a place it knows. */
const chipotle = {
  status: 'ok',
  place: 'Chipotle',
  picks: [
    { name: 'Chicken burrito bowl', portion: '1 bowl', calories: 655, protein_g: 48, why: 'Chicken and beans stack up', power_ups: [{ name: 'Double chicken', adds: 'double chicken', calories: 180, protein_g: 32 }] },
    { name: 'Steak salad', portion: '1 salad', calories: 480, protein_g: 39, why: 'Steak with no rice', power_ups: [] },
    { name: 'Barbacoa bowl', portion: '1 bowl', calories: 690, protein_g: 52, why: 'Barbacoa leads the menu', power_ups: [{ name: 'Add cheese', adds: 'cheese', calories: 110, protein_g: 6 }] },
  ],
};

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
  await clearSpots(null, { erase: false });
  invoke.mockResolvedValue({ data: { status: 'fallback' }, error: null });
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

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  params.useLocalSearchParams.mockReturnValue({});
});

describe('Eating out (Stage 36)', () => {
  it('asks where you are eating: snap the menu, type the place, or tap one of 20 kinds of food', async () => {
    await open();
    expect(text()).toContain(copy.eatingOut.title);
    expect(screen.getByTestId('out-snap')).toBeTruthy();
    expect(screen.getByTestId('out-input')).toBeTruthy();
    for (const c of CUISINES) expect(screen.getByTestId(`out-cuisine-${c}`)).toBeTruthy();
    expect(text()).not.toContain(copy.eatingOut.spotsTitle);
    expect(screen.getByTestId('out-go').props.accessibilityState).toMatchObject({ disabled: true });
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
    expect(track).toHaveBeenCalledWith('eating_out_opened', { from: 'quick' });
  });

  it('puts the kinds of food from kitchens they love first, each with a heart (Stage 53)', async () => {
    await open({ from: 'quick' }, { ...sam, kitchens: ['southeast_asian', 'indian'] });
    const tiles = screen.getAllByTestId(/^out-cuisine-(?!loved)/).map((t) => t.props.testID);
    expect(tiles.slice(0, 3)).toEqual(['out-cuisine-indian', 'out-cuisine-thai', 'out-cuisine-vietnamese']);
    expect(screen.getByTestId('out-cuisine-loved-vietnamese')).toBeTruthy();
    expect(tiles).toHaveLength(CUISINES.length);
    expect(screen.getByTestId('out-cuisine-loved-thai')).toBeTruthy();
    expect(screen.queryByTestId('out-cuisine-loved-burgers')).toBeNull();
    expect(screen.getByTestId('out-cuisine-thai').props.accessibilityLabel).toBe('Thai, a kitchen you love');
  });

  it('a kind of food gives the top protein orders at once, best first, with the best one already in your order', async () => {
    await open();
    await press('out-cuisine-mexican');
    expect(invoke).not.toHaveBeenCalled();
    expect(label('out-place')).toBe('Mexican');
    expect(label('out-via')).toContain(copy.eatingOut.via.guide);
    expect(label('out-pick-0-name')).toBe('Chicken fajitas');
    expect(label('out-pick-1-name')).toBe('Chicken burrito bowl');
    expect(label('out-pick-4-name')).toBe('Sofritas tofu bowl');
    expect(screen.getByTestId('out-pick-0-best')).toBeTruthy();
    expect(screen.queryByTestId('out-pick-1-best')).toBeNull();
    expect(label('out-pick-0-protein')).toBe('+52g protein');
    expect(label('out-pick-0-add')).toContain(copy.eatingOut.added);
    expect(label('out-pick-1-add')).toContain(copy.eatingOut.add);
    expect(label('out-order')).toBe('1 order, +52g protein');
    // 30g so far today: the bar shows where 52g more lands.
    expect(screen.getByTestId('out-bar')).toBeTruthy();
    expect(text()).toContain('820 cal');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(track).toHaveBeenCalledWith('eating_out_read', { via: 'guide', picks: 5 });
  });

  it('power-ups add protein to an order, and Log my order logs every dish and goes back to Home', async () => {
    await open();
    await press('out-cuisine-mexican');
    // Fajitas: a side of black beans.
    expect(label('out-pick-0-up-0')).toBe('Side of black beans +8g');
    await press('out-pick-0-up-0');
    expect(screen.getByTestId('out-pick-0-up-0').props.accessibilityState).toMatchObject({ checked: true });
    expect(label('out-pick-0-protein')).toBe('+60g protein');
    expect(label('out-order')).toBe('1 order, +60g protein');
    // A power-up on an order not in yet adds that order too.
    await press('out-pick-2-up-0');
    expect(label('out-pick-2-add')).toContain(copy.eatingOut.added);
    expect(label('out-order')).toBe('2 orders, +117g protein');
    // Taking it out again.
    await press('out-pick-2-add');
    expect(label('out-order')).toBe('1 order, +60g protein');
    await press('out-pick-1-add');
    expect(label('out-order')).toBe('2 orders, +106g protein');

    await press('out-log');
    const logged = loggedMeals();
    expect(logged.map((m) => [m.foodName, m.proteinGPerServing, m.caloriesPerServing])).toEqual([
      ['Chicken fajitas with black beans', 60, 950],
      ['Chicken burrito bowl', 46, 620],
    ]);
    expect(logged.every((m) => m.isEstimate)).toBe(true);
    expect(router.back).toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('eating_out_logged', { items: 2, via: 'guide' });
    expect(spotsStore.get().spots[0]).toMatchObject({ place: 'Mexican', cuisine: 'mexican' });
    expect(spotsStore.get().spots[0].lines.map((l) => l.name)).toEqual(['Chicken fajitas with black beans', 'Chicken burrito bowl']);
  });

  it('an empty order cannot be logged', async () => {
    await open();
    await press('out-cuisine-burgers');
    await press('out-pick-0-add');
    expect(label('out-order')).toBe(copy.eatingOut.orderEmpty);
    expect(screen.getByTestId('out-log').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByTestId('out-bar')).toBeNull();
  });

  it('a place by name asks the coach, which knows its menu', async () => {
    invoke.mockResolvedValue({ data: chipotle, error: null });
    await open();
    await typePlace('  chipotle ');
    expect(invoke).toHaveBeenCalledWith('eating-out', { timeout: expect.any(Number), body: { tz: expect.any(String), lang: 'en', place: 'chipotle' } });
    expect(label('out-place')).toBe('Chipotle');
    expect(label('out-via')).toContain(copy.eatingOut.via.ai);
    expect(label('out-pick-0-name')).toBe('Barbacoa bowl');
    expect(label('out-pick-1-name')).toBe('Chicken burrito bowl');
    expect(label('out-pick-2-name')).toBe('Steak salad');
    expect(label('out-pick-1-up-0')).toBe('Double chicken +32g');
    expect(screen.queryByTestId('out-notice')).toBeNull();
    expect(text()).not.toMatch(BANNED);
    expect(track).toHaveBeenCalledWith('eating_out_read', { via: 'ai', picks: 3 });
    await press('out-log');
    expect(loggedMeals().map((m) => m.foodName)).toEqual(['Barbacoa bowl']);
    expect(track).toHaveBeenCalledWith('eating_out_logged', { items: 1, via: 'ai' });
    expect(spotsStore.get().spots[0].place).toBe('Chipotle');
  });

  it("when the coach can't answer, a place that sounds like a kind of food gets that kind's picks", async () => {
    await open();
    await typePlace('Taco Bell');
    expect(label('out-place')).toBe('Taco Bell');
    expect(label('out-via')).toContain(copy.eatingOut.via.guide);
    expect(label('out-pick-0-name')).toBe('Chicken fajitas');
    expect(screen.queryByTestId('out-notice')).toBeNull();
  });

  it('past the AI limit, the picks still come, and it says why', async () => {
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'day' }, error: null });
    await open();
    await typePlace('Five Guys');
    expect(label('out-pick-0-name')).toBe('Double cheeseburger');
    expect(label('out-notice')).toBe(copy.eatingOut.limitGuide);
  });

  it("a place it doesn't know asks for the kind of food, and keeps the name", async () => {
    await open();
    await typePlace("Grandma's kitchen");
    expect(screen.getByTestId('out-unknown')).toBeTruthy();
    expect(text()).toContain(copy.eatingOut.unknownTitle);
    expect(text()).toContain(copy.eatingOut.unknownLine);
    await press('out-cuisine-italian');
    expect(label('out-place')).toBe("Grandma's kitchen");
    expect(screen.getByTestId('out-pick-0')).toBeTruthy();
    await press('out-start-over');
    expect(text()).toContain(copy.eatingOut.title);
  });

  it('Your spots: the same order again in one tap', async () => {
    await saveSpot('Chipotle', 'mexican', [{ name: 'Barbacoa bowl with cheese', portion: '1 bowl', calories: 800, proteinG: 58 }], Date.now() - 86_400_000);
    await clearSpots(null, { erase: false });
    await open();
    expect(text()).toContain(copy.eatingOut.spotsTitle);
    expect(label('out-spot-0')).toContain('Chipotle');
    expect(label('out-spot-0')).toContain('+58g');
    await press('out-spot-0-again');
    expect(loggedMeals().map((m) => [m.foodName, m.proteinGPerServing])).toEqual([['Barbacoa bowl with cheese', 58]]);
    expect(router.back).toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('eating_out_logged', { items: 1, via: 'again' });
  });

  it('tapping a spot reads that place again', async () => {
    await saveSpot('Thai', 'thai', [{ name: 'Pad thai', portion: '1 plate', calories: 800, proteinG: 30 }]);
    await clearSpots(null, { erase: false });
    await open();
    await press('out-spot-0');
    expect(invoke).not.toHaveBeenCalled();
    expect(label('out-place')).toBe('Thai');
    expect(label('out-via')).toContain(copy.eatingOut.via.guide);
  });

  it('only shows what fits how you eat', async () => {
    await open({ from: 'quick' }, { ...sam, diet: 'vegan' });
    await press('out-cuisine-mexican');
    expect(label('out-pick-0-name')).toBe('Sofritas tofu bowl');
    expect(screen.queryByTestId('out-pick-1')).toBeNull();
    expect(label('out-notice')).toBe(copy.eatingOut.fewPicks);
    expect(text()).not.toMatch(/chicken|steak|cheese/i);
  });

  it('keeps calories out of sight for protein-only', async () => {
    await open({ from: 'quick' }, { ...sam, calorieView: 'protein_only' });
    await press('out-cuisine-mexican');
    expect(text()).not.toMatch(/\bcal\b/);
    expect(label('out-pick-0-protein')).toBe('+52g protein');
  });

  it('opened with a place from the coach, it reads it right away', async () => {
    invoke.mockResolvedValue({ data: chipotle, error: null });
    await open({ from: 'coach', place: 'Chipotle' });
    expect(track).toHaveBeenCalledWith('eating_out_opened', { from: 'coach' });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(label('out-place')).toBe('Chipotle');
  });

  it('snapping a menu reads what is on it', async () => {
    invoke.mockResolvedValue({ data: { ...chipotle, place: 'Lucky Noodle' }, error: null });
    await open();
    await press('out-snap');
    expect(screen.getByTestId('out-camera')).toBeTruthy();
    expect(text()).toContain(copy.eatingOut.cameraHint);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('out-shoot');
    expect(preparePhoto).toHaveBeenCalledWith('file:///menu.jpg', 4032, 3024);
    expect(invoke).toHaveBeenCalledWith('eating-out', { timeout: expect.any(Number), body: { tz: expect.any(String), lang: 'en', image_base64: '/9j/menu' } });
    expect(label('out-place')).toBe('Lucky Noodle');
    expect(label('out-via')).toContain(copy.eatingOut.via.menu);
    expect(screen.queryByTestId('out-snap-instead')).toBeNull();
    expect(track).toHaveBeenCalledWith('eating_out_read', { via: 'menu', picks: 3 });
  });

  it("a photo that isn't a menu, or a menu it can't read, goes back with a note", async () => {
    invoke.mockResolvedValue({ data: { status: 'ok', place: '', picks: [] }, error: null });
    await open();
    await press('out-snap');
    await press('out-shoot');
    expect(label('out-notice')).toBe(copy.eatingOut.notMenu);
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'day' }, error: null });
    await press('out-snap');
    await press('out-shoot');
    expect(label('out-notice')).toBe(copy.eatingOut.menuLimit);
    invoke.mockRejectedValue(new Error('offline'));
    await press('out-snap');
    await press('out-shoot');
    expect(label('out-notice')).toBe(copy.eatingOut.menuFailed);
  });

  it('works the same with Reduce Motion', async () => {
    await setReduceMotion(true);
    await open();
    await press('out-cuisine-pizza');
    expect(screen.getByTestId('out-pick-0')).toBeTruthy();
    await press('out-pick-0-up-0');
    expect(label('out-order')).toMatch(/^1 order, \+\d+g protein$/);
    await setReduceMotion(false);
  });

  it("opened before today's meals are in, it fetches them and shows the bar once they land", async () => {
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
    const rpc = getSupabase().rpc as unknown as jest.Mock;
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    await open();
    expect(rpc).toHaveBeenCalledWith('home_snapshot', expect.anything());
    await press('out-cuisine-burgers');
    // No bar from a made-up zero.
    expect(screen.queryByTestId('out-bar')).toBeNull();
    expect(label('out-order')).toBe('1 order, +44g protein');
  });

  it('signed out (a link opened on its own), it goes back to the start', async () => {
    const routerMock = jest.requireMock('expo-router') as { Redirect: unknown };
    const original = routerMock.Redirect;
    const redirect = jest.fn(() => null);
    routerMock.Redirect = redirect;
    try {
      params.useLocalSearchParams.mockReturnValue({});
      profileStore.set(null);
      bootStore.set({ ready: false, hasProfile: false });
      await render(<EatingOutScreen />);
      await settle();
      expect(redirect).not.toHaveBeenCalled(); // still starting up: wait
      await act(async () => {
        bootStore.set({ ready: true, hasProfile: false });
      });
      expect(redirect).toHaveBeenCalledWith(expect.objectContaining({ href: '/' }), undefined);
      expect(screen.queryByTestId('out-input')).toBeNull();
    } finally {
      routerMock.Redirect = original;
      await act(async () => {
        bootStore.set({ ready: true, hasProfile: true });
      });
    }
  });

  it('Back goes home without logging', async () => {
    await open();
    await press('out-back');
    expect(router.back).toHaveBeenCalled();
    expect(loggedMeals()).toEqual([]);
  });
});
