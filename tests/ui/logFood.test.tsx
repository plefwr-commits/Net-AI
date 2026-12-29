import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { lookupBarcode, preparePhoto, scanPhoto, searchFoods } from '@/log/api.ts';
import { clearScanFixes } from '@/log/scanFixes.ts';
import { earlierLogStore, lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { freshenPhoto } from '@/photos/freshen.ts';
import { clearMealPhotos, loadMealPhotos, mealPhotosStore, setKeepPhotos } from '@/photos/mealPhotos.ts';
import { LogFoodScreen } from '@/screens/log/LogFoodScreen.tsx';

import { meal, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';
import { photoFolder } from './photoFilesMock.ts';

const mockCamera: { props: Record<string, unknown> | null } = { props: null };

const mockPermission = { now: { granted: true, canAskAgain: true }, ask: jest.fn() };

jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  const CameraView = React.forwardRef(function CameraView(props: Record<string, unknown>, ref: unknown) {
    React.useImperativeHandle(ref, () => ({
      takePictureAsync: async () => ({ uri: 'file:///photo.jpg', width: 4032, height: 3024 }),
    }));
    const ready = React.useEffectEvent(() => (props.onCameraReady as (() => void) | undefined)?.());
    React.useEffect(() => {
      ready();
    }, []);
    mockCamera.props = props;
    return React.createElement(View, { testID: 'camera' });
  });
  return { CameraView, useCameraPermissions: () => [mockPermission.now, mockPermission.ask] };
});
jest.mock('@/log/api.ts', () => ({
  searchFoods: jest.fn(),
  scanPhoto: jest.fn(),
  preparePhoto: jest.fn(async () => ({ base64: '/9j/resized', uri: 'file:///small.jpg' })),
  lookupBarcode: jest.fn(),
}));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useRouter: () => router, useLocalSearchParams: () => mockParams, Redirect: () => null, Slot: () => null };
});

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const loggedMeals = () =>
  outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));

const banana = {
  id: 173944,
  name: 'Banana',
  kcalPer100g: 89,
  proteinGPer100g: 1.1,
  portions: [
    { label: '1 medium', grams: 118 },
    { label: '100 g', grams: 100 },
  ],
};

beforeEach(async () => {
  jest.clearAllMocks();
  // Nothing remembered from the photos of the test before.
  await clearScanFixes('user-1', { erase: true });
  mockParams = {};
  mockCamera.props = null;
  mockPermission.now = { granted: true, canAskAgain: true };
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  lastLogStore.set(null);
  earlierLogStore.set(null);
  momentTriggerStore.set(null);
});

async function wait(ms: number) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

describe('Log food: search', () => {
  it('finds a food, confirms the portion in one tap and logs it optimistically', async () => {
    (searchFoods as jest.Mock).mockResolvedValue([banana]);
    mockParams = { mode: 'search' };
    await render(<LogFoodScreen />);
    await fireEvent.changeText(screen.getByTestId('search-input'), 'banana');
    await wait(300);
    expect(searchFoods).toHaveBeenCalledWith('banana');
    await fireEvent.press(screen.getByTestId('search-result-173944'));
    expect(screen.getByTestId('confirm-meal')).toBeTruthy();
    expect(screen.queryByTestId('confirm-estimate')).toBeNull(); // search data is not an AI estimate
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('confirm-servings-2'));
    // Protein first and in whole grams; a screen reader hears both as one line.
    expect(text()).toMatch(/3g \| protein \| 210 \| calories/);
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('210 cal, 3g protein');
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Banana', portion: '1 medium', servings: 2, caloriesPerServing: 105, source: 'search', isEstimate: false }),
    ]);
  });

  it('says a world dish from the food list is an estimate (Stage 53)', async () => {
    (searchFoods as jest.Mock).mockResolvedValue([{ id: 9100010, name: 'Pupusa with beans and cheese', kcalPer100g: 230, proteinGPer100g: 9, portions: [{ label: '1 pupusa', grams: 130 }], estimate: true }]);
    mockParams = { mode: 'search' };
    await render(<LogFoodScreen />);
    await fireEvent.changeText(screen.getByTestId('search-input'), 'pupusa');
    await wait(300);
    await fireEvent.press(screen.getByTestId('search-result-9100010'));
    expect(screen.getByTestId('confirm-estimate')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Pupusa with beans and cheese', source: 'search', isEstimate: true })]);
    expect(router.back).toHaveBeenCalled();
    expect(lastLogStore.get()).not.toBeNull(); // Home plays the log reaction
  });
});

describe('Log food: Just say it (Stage 34)', () => {
  it('opens Talk to log from Log food', async () => {
    await render(<LogFoodScreen />);
    expect(text()).toContain('Just say it');
    expect(text()).toContain('Say everything you ate in one go');
    await fireEvent.press(screen.getByTestId('log-say'));
    expect(router.push).toHaveBeenCalledWith('/say');
  });

  it('opens Eating out from Log food (Stage 36)', async () => {
    await render(<LogFoodScreen />);
    expect(text()).toContain('Eating out?');
    await fireEvent.press(screen.getByTestId('log-out'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/out', params: { from: 'log' } });
  });

  it('starts a search for a food Talk to log could not find', async () => {
    (searchFoods as jest.Mock).mockResolvedValue([banana]);
    mockParams = { mode: 'search', q: 'a kombucha' };
    await render(<LogFoodScreen />);
    expect(screen.getByTestId('search-input').props.value).toBe('a kombucha');
    await wait(300);
    expect(searchFoods).toHaveBeenCalledWith('a kombucha');
  });
});

describe('Log food: your photo goes with the meal (Premium Part 3)', () => {
  const sure = { status: 'ok', confident: true, guesses: [{ food_name: 'Chicken burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42 }] };
  const kept = () => mealPhotosStore.get().photos;

  beforeEach(async () => {
    photoFolder.reset();
    await clearMealPhotos('user-1', { erase: true });
    await loadMealPhotos();
  });

  it('shows the photo to confirm, says it stays on the phone, and keeps it with the meal', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(screen.getByTestId('confirm-photo-image').props.source).toEqual({ uri: 'file:///small.jpg' });
    expect(text()).toContain('Stays on this phone');
    expect(photoFolder.dropped).toEqual(['file:///photo.jpg']); // the camera's original
    expect(kept()).toEqual([]);
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(kept()).toEqual([expect.objectContaining({ mealId: loggedMeals()[0].id, name: 'Chicken burrito bowl' })]);
  });

  it('reads a photo you already took the same way, and does nothing when the picker is closed', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap-library'));
    await wait(0);
    expect(scanPhoto).not.toHaveBeenCalled();
    expect(screen.getByTestId('camera')).toBeTruthy();
    (launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///copy.heic', width: 3024, height: 4032 }] });
    await fireEvent.press(screen.getByTestId('snap-library'));
    await wait(0);
    expect(launchImageLibraryAsync).toHaveBeenLastCalledWith({ mediaTypes: ['images'], quality: 1 });
    expect(preparePhoto).toHaveBeenCalledWith('file:///copy.heic', 3024, 4032);
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(kept()).toEqual([expect.objectContaining({ mealId: loggedMeals()[0].id })]);
  });

  it('opens on the camera: the shutter is the one gold button, and the flash turns on and off', async () => {
    await render(<LogFoodScreen />);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.getByTestId('snap').props.accessibilityLabel).toBe('Snap');
    const order = JSON.stringify(screen.toJSON());
    expect(order.indexOf('"camera"')).toBeLessThan(order.indexOf('"log-say"'));
    expect(mockCamera.props?.flash).toBe('off');
    await fireEvent.press(screen.getByTestId('snap-flash'));
    expect(mockCamera.props?.flash).toBe('on');
  });

  it('lights the photo up on the phone, while the scan reads it as it was taken', async () => {
    photoFolder.fresh = 'file:///fresh.jpg';
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(scanPhoto).toHaveBeenCalledWith('/9j/resized');
    expect(freshenPhoto).toHaveBeenCalledWith('file:///photo.jpg', 4032, 3024);
    expect(screen.getByTestId('confirm-photo-fresh').props.source).toEqual({ uri: 'file:///fresh.jpg' });
    expect(photoFolder.dropped).toEqual(['file:///photo.jpg']);
    await fireEvent.press(screen.getByTestId('log-it'));
    expect([...photoFolder.kept.values()]).toEqual(['file:///fresh.jpg']);
    expect(photoFolder.dropped).toContain('file:///small.jpg');
  });

  it('keeps the photo as it was taken with fresh light switched off', async () => {
    photoFolder.fresh = 'file:///fresh.jpg';
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    await fireEvent.press(screen.getByTestId('confirm-photo-light'));
    await wait(0);
    expect(screen.queryByTestId('confirm-photo-fresh')).toBeNull();
    expect(screen.getByTestId('confirm-photo-image').props.source).toEqual({ uri: 'file:///small.jpg' });
    await fireEvent.press(screen.getByTestId('log-it'));
    expect([...photoFolder.kept.values()]).toEqual(['file:///small.jpg']);
    expect(photoFolder.dropped).toContain('file:///fresh.jpg');
  });

  it('can leave the photo out', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    await fireEvent.press(screen.getByTestId('confirm-photo-out'));
    expect(screen.queryByTestId('confirm-photo')).toBeNull();
    expect(photoFolder.dropped).toContain('file:///small.jpg');
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()).toHaveLength(1);
    expect(kept()).toEqual([]);
  });

  it('carries the photo to a search when the guess is wrong', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    (searchFoods as jest.Mock).mockResolvedValue([banana]);
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    await fireEvent.press(screen.getByText('Not right? Search instead'));
    expect(screen.getByTestId('photo-strip')).toBeTruthy();
    expect(text()).toContain('Your photo goes with whatever you pick.');
    await fireEvent.changeText(screen.getByTestId('search-input'), 'banana');
    await wait(300);
    await fireEvent.press(screen.getByTestId('search-result-173944'));
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(kept()).toEqual([expect.objectContaining({ name: 'Banana', slug: 'banana' })]);
  });

  it('keeps the photo to look at while it is unsure, and can take another', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue({ status: 'fallback' });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(screen.getByTestId('photo-strip')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('photo-again'));
    expect(screen.getByTestId('camera')).toBeTruthy();
    expect(photoFolder.dropped).toContain('file:///small.jpg');
  });

  it('throws the photo away when nothing is logged', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    const view = await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    await view.unmount();
    expect(photoFolder.dropped).toContain('file:///small.jpg');
    expect(kept()).toEqual([]);
  });

  it('does not say it stays, or keep it, when photos are switched off', async () => {
    await setKeepPhotos(false);
    (scanPhoto as jest.Mock).mockResolvedValue(sure);
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(screen.getByTestId('confirm-photo')).toBeTruthy();
    expect(screen.queryByTestId('confirm-photo-stays')).toBeNull();
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(photoFolder.dropped).toContain('file:///small.jpg');
    expect(kept()).toEqual([]);
  });
});

describe('Log food: photo', () => {
  it('resizes, scans and confirms a confident guess as an estimate', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue({
      status: 'ok',
      confident: true,
      guesses: [{ food_name: 'Chicken burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42 }],
    });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(scanPhoto).toHaveBeenCalledWith('/9j/resized');
    expect(screen.getByTestId('confirm-estimate')).toBeTruthy();
    expect(text()).toContain('Estimate. Adjust if needed.');
    expect(loggedMeals()).toHaveLength(0); // nothing is logged without the tap
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Chicken burrito bowl', source: 'photo', isEstimate: true })]);
  });

  it('keeps the plants and fiber Claude saw, for the plant garden (Stage 43)', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue({
      status: 'ok',
      confident: true,
      guesses: [
        { food_name: 'Chicken burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42, fiber_g: 12.4, plants: ['black bean', 'brown rice', 'pico de gallo', 'dragonfruit leaf'] },
      ],
    });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    await fireEvent.press(screen.getByTestId('log-it'));
    const [logged] = loggedMeals();
    expect(logged.plants).toEqual(['black beans', 'brown rice', 'tomato']);
    expect(logged.fiberGPerServing).toBe(12.4);
  });

  it('stores nothing extra for a photo from an older server, and the name still finds plants later', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue({
      status: 'ok',
      confident: true,
      guesses: [{ food_name: 'Chicken burrito bowl', portion: '1 bowl', calories: 650, protein_g: 42 }],
    });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()[0]).toMatchObject({ plants: null, fiberGPerServing: null });
  });

  it('shows the top 3 guesses and a search box when unsure, and logs nothing until a tap', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue({
      status: 'ok',
      confident: false,
      guesses: [
        { food_name: 'Chicken curry', portion: '1 bowl', calories: 520, protein_g: 32 },
        { food_name: 'Lentil dal', portion: '1 bowl', calories: 380, protein_g: 18 },
        { food_name: 'Butter chicken', portion: '1 bowl', calories: 610, protein_g: 35 },
      ],
    });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(screen.getByTestId('guess-0')).toBeTruthy();
    expect(screen.getByTestId('guess-2')).toBeTruthy();
    expect(screen.getByTestId('search-input')).toBeTruthy();
    expect(loggedMeals()).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('guess-1'));
    expect(text()).toContain('Lentil dal');
    expect(loggedMeals()).toHaveLength(0);
  });

  it('keeps the photo when the scan never got through, and reads it again in one tap', async () => {
    (scanPhoto as jest.Mock).mockResolvedValueOnce({ status: 'fallback' }).mockResolvedValueOnce({
      status: 'ok',
      confident: true,
      guesses: [{ food_name: 'Ramen', portion: '1 bowl', calories: 550, protein_g: 28 }],
    });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(text()).toContain('Your photo is still here. Read it again, or search for the food below.');
    expect(screen.getByTestId('photo-strip')).toBeTruthy();
    expect(screen.getByTestId('search-input')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('scan-again'));
    await wait(0);
    // The same picture, not a new one.
    expect(preparePhoto).toHaveBeenCalledTimes(1);
    expect(scanPhoto).toHaveBeenNthCalledWith(2, '/9j/resized');
    expect(text()).toContain('Ramen');
    expect(screen.getByTestId('confirm-photo')).toBeTruthy();
  });

  it('says so when there is no meal in the photo, and opens the camera again', async () => {
    (scanPhoto as jest.Mock).mockResolvedValue({ status: 'ok', confident: false, guesses: [] });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(text()).toContain("I can't spot a meal in that one");
    expect(screen.queryByTestId('scan-again')).toBeNull(); // reading it again would see the same
    await fireEvent.press(screen.getByTestId('scan-another'));
    expect(screen.getByTestId('camera')).toBeTruthy();
  });

  it('offers the search when a photo takes long, and drops the answer that comes after', async () => {
    jest.useFakeTimers();
    try {
      let answer: (r: unknown) => void = () => {};
      (scanPhoto as jest.Mock).mockReturnValue(new Promise((resolve) => (answer = resolve)));
      await render(<LogFoodScreen />);
      await fireEvent.press(screen.getByTestId('snap'));
      await act(async () => jest.advanceTimersByTime(6000));
      expect(text()).toContain('Reading your meal');
      expect(screen.queryByTestId('scan-skip')).toBeNull();
      await act(async () => jest.advanceTimersByTime(2000));
      expect(text()).toContain('Still reading, hang on');
      await fireEvent.press(screen.getByTestId('scan-skip'));
      expect(screen.getByTestId('photo-strip')).toBeTruthy();
      expect(screen.getByTestId('search-input')).toBeTruthy();
      await act(async () => answer({ status: 'ok', confident: true, guesses: [{ food_name: 'Ramen', portion: '1 bowl', calories: 550, protein_g: 28 }] }));
      expect(screen.queryByTestId('confirm-meal')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('tells a guest who used their 3 scans to sign up, with search still there', async () => {
    sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: true });
    (scanPhoto as jest.Mock).mockResolvedValue({ status: 'limit', scope: 'guest_lifetime' });
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('snap'));
    await wait(0);
    expect(screen.getByTestId('scan-limit').props.children).toBe('Sign up free to keep scanning.');
    expect(screen.getByTestId('scan-limit-search').props.children).toBe('Or search for the food below. That always works.');
    expect(screen.getByTestId('search-input')).toBeTruthy();
  });
});

describe('Log food: before the camera is allowed', () => {
  it('asks on one clear card, and a photo already on the phone works without it', async () => {
    mockPermission.now = { granted: false, canAskAgain: true };
    (scanPhoto as jest.Mock).mockResolvedValue({ status: 'ok', confident: true, guesses: [{ food_name: 'Ramen', portion: '1 bowl', calories: 550, protein_g: 28 }] });
    await render(<LogFoodScreen />);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('camera-allow'));
    expect(mockPermission.ask).toHaveBeenCalled();
    (launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///copy.jpg', width: 10, height: 10 }] });
    await fireEvent.press(screen.getByTestId('camera-gate-library'));
    await wait(0);
    expect(screen.getByTestId('confirm-meal')).toBeTruthy();
  });

  it('with access off, the way back is the phone settings', async () => {
    mockPermission.now = { granted: false, canAskAgain: false };
    await render(<LogFoodScreen />);
    expect(screen.queryByTestId('camera-allow')).toBeNull();
    expect(screen.getByTestId('camera-settings')).toBeTruthy();
  });
});

describe('Log food: search, with what they logged before', () => {
  const yogurt = () => meal({ foodName: 'Greek yogurt', portion: '1 cup', servings: 2, caloriesPerServing: 150, proteinGPerServing: 20, isEstimate: false, source: 'search', loggedAt: new Date(Date.now() - 86_400_000).toISOString() });
  beforeEach(() => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-11-30T00:00:00.000Z'), recentMeals: [yogurt()] }, status: 'ready', loads: 1 });
    mockParams = { mode: 'search' };
  });
  afterEach(() => homeDataStore.set({ server: null, status: 'idle', loads: 0 }));

  it('shows it first, before the food list answers, and logs it as much as last time', async () => {
    (searchFoods as jest.Mock).mockReturnValue(new Promise(() => {}));
    await render(<LogFoodScreen />);
    await fireEvent.changeText(screen.getByTestId('search-input'), 'yog');
    await fireEvent.press(screen.getByTestId('search-past-greek yogurt|1 cup'));
    expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('300 cal, 40g protein');
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Greek yogurt', portion: '1 cup', servings: 2, source: 'recent', isEstimate: false })]);
  });

  it('has it too when the screen opens before the numbers do (the widget, Siri)', async () => {
    const { server } = homeDataStore.get();
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
    await render(<LogFoodScreen />);
    expect(screen.queryByTestId('usuals')).toBeNull();
    await act(async () => homeDataStore.set({ server, status: 'ready', loads: 1 }));
    expect(screen.getByTestId('usuals')).toBeTruthy();
    (searchFoods as jest.Mock).mockResolvedValue([]);
    await fireEvent.changeText(screen.getByTestId('search-input'), 'greek');
    expect(screen.getByTestId('search-past-greek yogurt|1 cup')).toBeTruthy();
  });

  it('says when it could not reach the food list, and tries again', async () => {
    (searchFoods as jest.Mock).mockResolvedValueOnce(null).mockResolvedValueOnce([banana]);
    await render(<LogFoodScreen />);
    await fireEvent.changeText(screen.getByTestId('search-input'), 'banana');
    await wait(300);
    expect(screen.getByTestId('search-offline')).toBeTruthy();
    expect(screen.queryByTestId('search-empty')).toBeNull(); // "no matches" would not be true
    await fireEvent.press(screen.getByTestId('search-retry'));
    await wait(300);
    expect(screen.getByTestId('search-result-173944')).toBeTruthy();
  });

  it('lets a food the list does not have be typed in, name and all', async () => {
    (searchFoods as jest.Mock).mockResolvedValue([]);
    await render(<LogFoodScreen />);
    await fireEvent.changeText(screen.getByTestId('search-input'), "grandma's pie");
    await wait(300);
    expect(screen.getByTestId('search-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('search-type'));
    expect(screen.getByTestId('type-name').props.value).toBe("grandma's pie");
  });
});

describe('Log food: barcode', () => {
  it('looks the same code up again when there was no signal', async () => {
    (lookupBarcode as jest.Mock).mockResolvedValueOnce({ status: 'error' }).mockResolvedValueOnce({
      status: 'found',
      food: { name: 'Oat bar', portion: '1 bar', caloriesPerServing: 230, proteinGPerServing: 10 },
    });
    mockParams = { mode: 'barcode' };
    await render(<LogFoodScreen />);
    const scan = () => act(async () => (mockCamera.props?.onBarcodeScanned as (r: { data: string; type: string }) => void)({ data: '012345678905', type: 'upc_a' }));
    await scan();
    await scan(); // still in the frame: not asked again on its own
    expect(lookupBarcode).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('barcode-retry'));
    await wait(0);
    expect(text()).toContain('Oat bar');
  });

  it('looks up a scanned product and confirms it', async () => {
    (lookupBarcode as jest.Mock).mockResolvedValue({
      status: 'found',
      food: { name: 'Protein bar', portion: '1 bar (60 g)', caloriesPerServing: 230, proteinGPerServing: 20 },
    });
    mockParams = { mode: 'barcode' };
    await render(<LogFoodScreen />);
    await act(async () => {
      (mockCamera.props?.onBarcodeScanned as (r: { data: string; type: string }) => void)({ data: '012345678905', type: 'upc_a' });
    });
    await wait(0);
    expect(lookupBarcode).toHaveBeenCalledWith('012345678905');
    expect(text()).toContain('Protein bar');
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()).toEqual([expect.objectContaining({ source: 'barcode', caloriesPerServing: 230 })]);
  });

  it('falls back to search with the scanner still open when the product is not found', async () => {
    (lookupBarcode as jest.Mock).mockResolvedValue({ status: 'not_found' });
    mockParams = { mode: 'barcode' };
    await render(<LogFoodScreen />);
    await act(async () => {
      (mockCamera.props?.onBarcodeScanned as (r: { data: string; type: string }) => void)({ data: '00000000', type: 'ean8' });
    });
    await wait(0);
    expect(text()).toContain("We couldn't find that product. Search for it instead.");
    expect(screen.getByTestId('search-input')).toBeTruthy();
    expect(screen.getByTestId('camera')).toBeTruthy();
  });
});

describe('Log food: your usuals', () => {
  function withMeals(meals: ReturnType<typeof meal>[]) {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-11-30T00:00:00.000Z'), recentMeals: meals }, status: 'ready', loads: 1 });
  }

  beforeEach(() => homeDataStore.set({ server: null, status: 'idle', loads: 0 }));

  it('is hidden until something has been logged', async () => {
    await render(<LogFoodScreen />);
    expect(screen.queryByTestId('usuals')).toBeNull();
  });

  it('logs a usual again in one tap, exactly as last time, and goes home', async () => {
    withMeals([
      meal({ foodName: 'Protein oats', portion: '1 bowl', servings: 1.5, caloriesPerServing: 320, proteinGPerServing: 24, loggedAt: '2026-11-28T14:00:00.000Z' }),
      meal({ foodName: 'Protein oats', portion: '1 bowl', servings: 1.5, caloriesPerServing: 320, proteinGPerServing: 24, loggedAt: '2026-11-29T14:00:00.000Z' }),
    ]);
    await render(<LogFoodScreen />);
    expect(text()).toContain('Your usuals');
    expect(text()).toContain('Protein oats');
    expect(text()).toContain('36g protein | 480 cal');
    expect(screen.getByLabelText('36g protein, 480 cal')).toBeTruthy();
    expect(text()).toContain('2 times lately');
    await fireEvent.press(screen.getByLabelText('Log Protein oats again'));
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Protein oats', portion: '1 bowl', servings: 1.5, caloriesPerServing: 320, proteinGPerServing: 24, source: 'recent' }),
    ]);
    expect(lastLogStore.get()).not.toBeNull();
    expect(router.back).toHaveBeenCalled();
  });
});

describe('Log food: type it in (Stage 9)', () => {
  it('logs the numbers as given, as a manual meal, after the same confirm step', async () => {
    mockParams = { mode: 'type' };
    await render(<LogFoodScreen />);
    expect(screen.getByTestId('type-next').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    await fireEvent.changeText(screen.getByTestId('type-name'), 'Burrito bowl');
    await fireEvent.changeText(screen.getByTestId('type-calories'), '820');
    await fireEvent.changeText(screen.getByTestId('type-protein'), '45');
    expect(screen.queryByTestId('type-note')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('type-next'));

    expect(screen.getByTestId('confirm-meal')).toBeTruthy();
    expect(screen.queryByTestId('confirm-estimate')).toBeNull(); // the user's own numbers
    expect(text()).toContain('Burrito bowl');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('log-it'));
    expect(loggedMeals()).toEqual([
      expect.objectContaining({ foodName: 'Burrito bowl', portion: '1 serving', servings: 1, caloriesPerServing: 820, proteinGPerServing: 45, isEstimate: false, source: 'manual' }),
    ]);
    expect(lastLogStore.get()).not.toBeNull();
    expect(router.back).toHaveBeenCalled();
  });

  it('keeps what was typed when going back from the confirm step, and names a nameless one', async () => {
    mockParams = { mode: 'type' };
    await render(<LogFoodScreen />);
    await fireEvent.changeText(screen.getByTestId('type-protein'), '30');
    await fireEvent.press(screen.getByTestId('type-next'));
    expect(text()).toContain('Quick add');
    await fireEvent.press(screen.getByTestId('screen-leave'));
    expect(screen.getByTestId('type-protein').props.value).toBe('30');
  });

  it('says so, kindly, for too much in one entry or protein the calories cannot hold', async () => {
    mockParams = { mode: 'type' };
    await render(<LogFoodScreen />);
    await fireEvent.changeText(screen.getByTestId('type-calories'), '6000');
    expect(screen.getByTestId('type-note').props.children).toBe('Up to 5,000 cal in one entry. Split it into two?');
    expect(screen.getByTestId('type-next').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    await fireEvent.changeText(screen.getByTestId('type-calories'), '100');
    await fireEvent.changeText(screen.getByTestId('type-protein'), '40');
    expect(screen.getByTestId('type-note').props.children).toBe('That is more protein than those calories can hold. Worth a second look.');
    expect(screen.getByTestId('type-next').props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
    expect(text()).not.toMatch(/\b(left|remaining|budgets?|goals?)\b/i);
  });
});

describe('Log food: a forgotten meal on an earlier day (Stage 8)', () => {
  beforeEach(() => {
    // 12pm in Chicago, Monday 2026-11-30. Only the clock is faked.
    jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('adds it to that day at the meal picked, starting on search, and hands Home the day', async () => {
    (searchFoods as jest.Mock).mockResolvedValue([banana]);
    mockParams = { day: '2026-11-28' };
    await render(<LogFoodScreen />);
    expect(screen.getByTestId('log-title').props.children).toBe('Add to Saturday');
    expect(text()).toContain('Saturday, November 28');
    expect(screen.getByTestId('earlier-meal-lunch').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(screen.getByTestId('search-input')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('earlier-meal-dinner'));
    await fireEvent.changeText(screen.getByTestId('search-input'), 'banana');
    await wait(300);
    await fireEvent.press(screen.getByTestId('search-result-173944'));
    expect(screen.getByTestId('earlier-note').props.children).toBe("Adding to Saturday's dinner");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(/\b(left|remaining|budgets?|goals?)\b/i);
    await fireEvent.press(screen.getByTestId('log-it'));

    const [logged] = loggedMeals();
    expect(logged).toMatchObject({ foodName: 'Banana', loggedAt: '2026-11-29T00:30:00.000Z' }); // 6:30pm Saturday in Chicago
    expect(earlierLogStore.get()).toEqual({ mealId: logged.id, day: '2026-11-28' });
    expect(lastLogStore.get()).toBeNull();
    expect(router.back).toHaveBeenCalled();
  });

  it('sends Just say it to the same day and meal (Stage 34)', async () => {
    mockParams = { day: '2026-11-28' };
    await render(<LogFoodScreen />);
    await fireEvent.press(screen.getByTestId('earlier-meal-dinner'));
    await fireEvent.press(screen.getByTestId('log-say'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/say', params: { day: '2026-11-28', meal: 'dinner' } });
  });

  it('is the normal Log food for today, a day more than 6 back, the future or junk', async () => {
    for (const day of ['2026-11-30', '2026-11-23', '2026-12-01', 'soon', '2026-02-31']) {
      mockParams = { day };
      const view = await render(<LogFoodScreen />);
      expect(screen.getByTestId('log-title').props.children).toBe('Log food');
      expect(screen.queryByTestId('earlier-meal')).toBeNull();
      await view.unmount();
    }
  });
});
