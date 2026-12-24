// The photo scan, made right: bigger and smaller, the name and numbers typed
// over it, and the same dish coming up the way they left it the next time.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { clearCalm, setNumbersOff } from '@/calm/calm.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { clearLearning, setLearning } from '@/learn/taste.ts';
import { scanPhoto, searchFoods } from '@/log/api.ts';
import { clearScanFixes, loadScanFixes, moveScanFixes, scanFixesStore } from '@/log/scanFixes.ts';
import { track } from '@/analytics/index.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { clearMealPhotos, loadMealPhotos, mealPhotosStore } from '@/photos/mealPhotos.ts';
import { LearnedScreen } from '@/screens/learned/LearnedScreen.tsx';
import { LogFoodScreen } from '@/screens/log/LogFoodScreen.tsx';

import { meal, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';
import { photoFolder } from './photoFilesMock.ts';

jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  const CameraView = React.forwardRef(function CameraView(props: Record<string, unknown>, ref: unknown) {
    React.useImperativeHandle(ref, () => ({ takePictureAsync: async () => ({ uri: 'file:///photo.jpg', width: 4032, height: 3024 }) }));
    const ready = React.useEffectEvent(() => (props.onCameraReady as (() => void) | undefined)?.());
    React.useEffect(() => {
      ready();
    }, []);
    return React.createElement(View, { testID: 'camera' });
  });
  return { CameraView, useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()] };
});
jest.mock('@/log/api.ts', () => ({
  searchFoods: jest.fn(),
  scanPhoto: jest.fn(),
  preparePhoto: jest.fn(async () => ({ base64: '/9j/resized', uri: 'file:///small.jpg' })),
  lookupBarcode: jest.fn(),
}));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useRouter: () => router, useLocalSearchParams: () => ({}), Redirect: () => null, Slot: () => null };
});

const KEY = 'net-ai/scan-fixes/v1/user-1';
const curry = { food_name: 'Chicken curry', portion: '1 bowl, about 400 g', calories: 520, protein_g: 32, fiber_g: 4, plants: ['onion'] };
const dal = { food_name: 'Lentil dal', portion: '1 bowl', calories: 380, protein_g: 18, fiber_g: 12, plants: ['lentil'] };
const stew = { food_name: 'Beef stew', portion: '1 bowl', calories: 450, protein_g: 30, fiber_g: 5, plants: ['carrot'] };
const banana = { id: 173944, name: 'Banana', kcalPer100g: 89, proteinGPer100g: 1.1, portions: [{ label: '1 medium', grams: 118 }] };

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const logged = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));
const fixes = () => scanFixesStore.get().fixes;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const sure = (...guesses: (typeof curry)[]) => (scanPhoto as jest.Mock).mockResolvedValue({ status: 'ok', confident: true, guesses });
const unsure = (...guesses: (typeof curry)[]) => (scanPhoto as jest.Mock).mockResolvedValue({ status: 'ok', confident: false, guesses });

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

/** Opens Log food fresh and takes a photo. */
async function snap() {
  await render(<LogFoodScreen />);
  await press('snap');
  await wait(0);
}

/** Logs what's on the confirm step and closes the screen. */
async function logIt() {
  await press('log-it');
  await wait(0);
  await screen.unmount();
}

beforeEach(async () => {
  jest.clearAllMocks();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  homeDataStore.set({ ...homeDataStore.get(), server: null });
  await clearScanFixes('user-1', { erase: true });
  await clearLearning('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearMealPhotos('user-1', { erase: true });
  photoFolder.reset();
  await loadMealPhotos();
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
});

describe('bigger and smaller', () => {
  it('moves the portion, the protein and the calories in one tap, and logs that', async () => {
    sure(curry);
    await snap();
    expect(text()).toContain('Is the size right?');
    expect(text()).toContain('Just right');
    expect(screen.queryByTestId('confirm-remember')).toBeNull();
    await press('size-bigger');
    expect(text()).toContain('A bit bigger');
    expect(text()).toContain('1 bowl, about 500 g');
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('650 cal, 40g protein');
    expect(text()).toContain("I'll remember this for next time.");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await logIt();
    expect(logged()).toEqual([expect.objectContaining({ foodName: 'Chicken curry', portion: '1 bowl, about 500 g', servings: 1, caloriesPerServing: 650, proteinGPerServing: 40, source: 'photo', isEstimate: true })]);
  });

  it('stops at half and at twice the size', async () => {
    sure(curry);
    await snap();
    for (let i = 0; i < 3; i++) await press('size-bigger');
    expect(text()).toContain('Twice the size');
    expect(screen.getByTestId('size-bigger').props.accessibilityState).toEqual({ disabled: true });
    for (let i = 0; i < 5; i++) await press('size-smaller');
    expect(text()).toContain('Half the size');
    expect(screen.getByTestId('size-smaller').props.accessibilityState).toEqual({ disabled: true });
  });

  it('asks how much they had on its own, and never takes that for the size', async () => {
    sure(curry);
    await snap();
    expect(text()).toContain('How much did you have?');
    expect(text()).toMatch(/1\/4 \| 1\/2 \| 3\/4 \| All \| Twice/);
    await press('confirm-servings-0.5');
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('260 cal, 16g protein');
    expect(screen.queryByTestId('confirm-remember')).toBeNull();
    await logIt();
    expect(logged()[0]).toMatchObject({ servings: 0.5, caloriesPerServing: 520 });
    expect(fixes()).toEqual([]);
  });

  it('is only for photos', async () => {
    (searchFoods as jest.Mock).mockResolvedValue([banana]);
    await render(<LogFoodScreen />);
    await press('log-mode-search');
    await fireEvent.changeText(screen.getByTestId('search-input'), 'banana');
    await wait(300);
    await press('search-result-173944');
    expect(screen.queryByTestId('size-bigger')).toBeNull();
    expect(screen.queryByTestId('confirm-edit')).toBeNull();
    expect(text()).not.toContain("I'll remember this");
    await logIt();
    expect(fixes()).toEqual([]);
  });
});

describe('the same meal, the next time', () => {
  it('sets the size they set last time, says so, and can go back to the scan', async () => {
    sure(curry);
    await snap();
    await press('size-bigger');
    await logIt();
    expect(fixes()).toEqual([expect.objectContaining({ kind: 'size', seen: 'Chicken curry', size: 1.25 })]);

    sure({ ...curry, food_name: 'chicken Curry', calories: 400, protein_g: 24 });
    await snap();
    expect(text()).toContain('Set to the size you picked last time.');
    expect(text()).toContain('A bit bigger');
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('500 cal, 30g protein');
    expect(screen.queryByTestId('confirm-remember')).toBeNull(); // it already does
    await press('confirm-use-scan');
    expect(screen.queryByTestId('confirm-last')).toBeNull();
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('400 cal, 24g protein');
    await logIt();
    expect(fixes()).toEqual([]); // the scan was right this time, so there's nothing to fix
  });

  it('shows what they picked instead when the scan makes the same mistake', async () => {
    sure(curry);
    (searchFoods as jest.Mock).mockResolvedValue([banana]);
    await snap();
    await fireEvent.press(screen.getByText('Not right? Search instead'));
    await fireEvent.changeText(screen.getByTestId('search-input'), 'banana');
    await wait(300);
    await press('search-result-173944');
    expect(text()).toContain("I'll remember this for next time.");
    await press('confirm-servings-2');
    await logIt();

    await snap();
    expect(text()).toContain('Banana');
    expect(text()).toContain('2 x 1 medium');
    expect(text()).toContain('Last time, you changed "Chicken curry" to this.');
    expect(screen.queryByTestId('confirm-estimate')).toBeNull(); // the food list's own numbers
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('210 cal, 3g protein');
    await logIt();
    expect(logged()[1]).toMatchObject({ foodName: 'Banana', portion: '2 x 1 medium', servings: 1, caloriesPerServing: 210, source: 'photo' });
    expect(fixes()).toHaveLength(1);

    // It really was curry today.
    await snap();
    await press('confirm-use-scan');
    expect(text()).toContain('Chicken curry');
    expect(text()).not.toContain('Banana');
    await logIt();
    expect(logged()[2]).toMatchObject({ foodName: 'Chicken curry', caloriesPerServing: 520 });
    expect(fixes()).toEqual([]);
  });

  it('puts it first when the scan is not sure', async () => {
    unsure(curry, dal, stew);
    await snap();
    expect(screen.queryByTestId('guess-kept')).toBeNull();
    await press('guess-1');
    await logIt();
    expect(fixes()).toEqual([expect.objectContaining({ kind: 'food', seen: 'Chicken curry', name: 'Lentil dal' })]);

    unsure(stew, curry, dal);
    await snap();
    expect(allText(screen.getByTestId('guess-kept')).join(' | ')).toContain('Lentil dal | 1 bowl, 380 cal, 18g protein | From last time');
    // Once in the list: the scan's own Lentil dal makes room for theirs.
    expect([0, 1, 2].map((i) => screen.queryByTestId(`guess-${i}`)).map((g) => (g ? allText(g)[0] : null))).toEqual(['Beef stew', 'Chicken curry', null]);
    await press('guess-kept');
    expect(text()).toContain('Last time, you changed "Chicken curry" to this.');
    await logIt();
    expect(fixes()).toHaveLength(1);
  });

  it('goes with a usual tapped while holding the photo, and the photo goes too', async () => {
    homeDataStore.set({ ...homeDataStore.get(), server: { ...emptyServerSnapshot('2026-11-30T00:00:00.000Z'), recentMeals: [meal({ id: 'm-oats', foodName: 'Overnight oats' })] } });
    unsure(curry, stew);
    await snap();
    const usual = screen.getAllByTestId(/^usual-/)[0];
    await fireEvent.press(usual);
    await wait(0);
    expect(logged()).toHaveLength(1);
    expect(mealPhotosStore.get().photos).toEqual([expect.objectContaining({ mealId: logged()[0].id })]);
    expect(fixes()).toEqual([expect.objectContaining({ seen: 'Chicken curry', name: 'Overnight oats' })]);
  });

  it('learns nothing from a food logged after the photo was put away', async () => {
    unsure(curry, dal);
    (searchFoods as jest.Mock).mockResolvedValue([banana]);
    await snap();
    await press('photo-strip-out');
    await fireEvent.changeText(screen.getByTestId('search-input'), 'banana');
    await wait(300);
    await press('search-result-173944');
    expect(screen.queryByTestId('confirm-remember')).toBeNull();
    await logIt();
    expect(fixes()).toEqual([]);
  });
});

describe('typing over the scan', () => {
  it('takes their name and numbers, and brings them back next time', async () => {
    sure(curry);
    await snap();
    await press('confirm-edit');
    expect(screen.getByTestId('fix-name').props.value).toBe('Chicken curry');
    expect(screen.getByTestId('fix-calories').props.value).toBe('520');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.changeText(screen.getByTestId('fix-calories'), '');
    await fireEvent.changeText(screen.getByTestId('fix-protein'), '');
    expect(screen.getByTestId('fix-done').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.changeText(screen.getByTestId('fix-calories'), '610');
    await fireEvent.changeText(screen.getByTestId('fix-protein'), '45');
    await press('fix-done');
    expect(screen.queryByTestId('confirm-estimate')).toBeNull(); // their own numbers aren't an estimate
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('610 cal, 45g protein');
    await logIt();
    expect(logged()[0]).toMatchObject({ foodName: 'Chicken curry', caloriesPerServing: 610, proteinGPerServing: 45, isEstimate: false });

    await snap();
    expect(text()).toContain('Just as you logged it last time.');
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('610 cal, 45g protein');
    await screen.unmount();

    // A plate twice as big isn't that plate.
    sure({ ...curry, calories: 1100 });
    await snap();
    expect(screen.queryByTestId('confirm-last')).toBeNull();
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('1,100 cal, 32g protein');
  });

  it('goes back with nothing changed', async () => {
    sure(curry);
    await snap();
    await press('size-bigger');
    await press('confirm-edit');
    await fireEvent.changeText(screen.getByTestId('fix-name'), 'Something else');
    await press('screen-leave');
    expect(text()).toContain('Chicken curry');
    expect(text()).toContain('A bit bigger');
    await press('confirm-edit');
    await press('fix-done');
    expect(text()).toContain('A bit bigger');
    expect(screen.getByTestId('confirm-estimate')).toBeTruthy();
  });

  it('asks only the name with numbers off, and shows no numbers anywhere', async () => {
    await setNumbersOff(true, 'settings');
    sure(curry);
    await snap();
    await press('size-bigger');
    expect(text()).toContain('A bit bigger');
    await press('confirm-edit');
    expect(screen.queryByTestId('fix-calories')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('fix-name'), 'Lentil dal');
    await press('fix-done');
    expect(text()).toContain('Lentil dal');
    expect(text()).not.toMatch(/\d cal|\dg protein|650|520/);
    await logIt();
    expect(logged()[0]).toMatchObject({ foodName: 'Lentil dal', caloriesPerServing: 650, isEstimate: true });
  });
});

describe('what it keeps', () => {
  async function fixCurry() {
    sure(curry);
    await snap();
    await press('size-bigger');
    await logIt();
  }

  it('stays on this phone, and no usage note says so', async () => {
    await fixCurry();
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]')).toHaveLength(1);
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/scan_fix|size|curry/i);
  });

  it('is on What I have learned, where one can be forgotten', async () => {
    await fixCurry();
    await render(<LearnedScreen />);
    await wait(0);
    expect(allText(screen.getByTestId('photo-fixes')).join(' | ')).toContain('Chicken curry | A bit bigger than the scan says');
    await press('photo-fix-forget-0');
    expect(screen.queryByTestId('photo-fixes')).toBeNull();
    expect(await AsyncStorage.getItem(KEY)).toBe('[]');
  });

  it('is neither used nor added to with learning off', async () => {
    await fixCurry();
    await setLearning(false);
    await snap();
    expect(screen.queryByTestId('confirm-last')).toBeNull();
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('520 cal, 32g protein');
    await press('size-smaller');
    expect(screen.queryByTestId('confirm-remember')).toBeNull();
    await logIt();
    expect(fixes()).toEqual([expect.objectContaining({ size: 1.25 })]);
  });

  it('comes back at the next sign-in, and is erased with the account', async () => {
    await fixCurry();
    await clearScanFixes('user-1', { erase: false });
    expect(fixes()).toEqual([]);
    await loadScanFixes();
    expect(fixes()).toHaveLength(1);
    await clearScanFixes('user-1', { erase: true });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it('comes along when a guest joins an account', async () => {
    await fixCurry();
    sessionStore.set({ status: 'ready', userId: 'user-2', isGuest: false });
    await moveScanFixes('user-1', 'user-2');
    expect(fixes()).toEqual([expect.objectContaining({ seen: 'Chicken curry' })]);
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
    await clearScanFixes('user-2', { erase: true });
  });

  it('starts over when it cannot be read', async () => {
    await AsyncStorage.setItem(KEY, '{oops');
    await loadScanFixes();
    expect(fixes()).toEqual([]);
  });
});
