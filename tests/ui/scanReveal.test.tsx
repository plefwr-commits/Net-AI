// While a photo is read, the words under it say what's being looked at, and the
// answer arrives by counting up, once. With Numbers off nothing is said about
// protein. With Reduce Motion it all stands still.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { sessionStore } from '@/auth/session.ts';
import { clearCalm, setNumbersOff } from '@/calm/calm.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { scanPhoto } from '@/log/api.ts';
import { clearScanFixes } from '@/log/scanFixes.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { clearMealPhotos, loadMealPhotos } from '@/photos/mealPhotos.ts';
import { LogFoodScreen } from '@/screens/log/LogFoodScreen.tsx';
import { duration } from '@/theme/tokens.ts';

import { SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, setReduceMotion } from './helpers.ts';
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
jest.mock('@/lib/haptics.ts', () => ({ ...jest.requireActual('@/lib/haptics.ts'), playHaptic: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useRouter: () => router, useLocalSearchParams: () => ({}), Redirect: () => null, Slot: () => null };
});

const curry = { food_name: 'Chicken curry', portion: '1 bowl, about 400 g', calories: 520, protein_g: 32, fiber_g: 4, plants: ['onion'] };
const text = () => allText(screen.toJSON()).join(' | ');
let answer: (guesses?: (typeof curry)[]) => void;

async function after(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function snap() {
  await render(<LogFoodScreen />);
  await after(0);
  await fireEvent.press(screen.getByTestId('snap'));
  await after(0);
}

async function answered() {
  await act(async () => answer());
  await after(0);
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z') });
  await setReduceMotion(false);
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  homeDataStore.set({ ...homeDataStore.get(), server: null });
  await clearScanFixes('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearMealPhotos('user-1', { erase: true });
  photoFolder.reset();
  await loadMealPhotos();
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  jest.clearAllMocks();
  (scanPhoto as jest.Mock).mockImplementation(() => new Promise((resolve) => (answer = (guesses = [curry]) => resolve({ status: 'ok', confident: true, guesses }))));
});

afterEach(() => jest.useRealTimers());

it('says what it is looking at, one thing after another, and stays on the last one', async () => {
  await snap();
  expect(screen.getByTestId('reading-light')).toBeTruthy();
  expect(screen.getByTestId('reading-corners')).toBeTruthy();
  const said: string[] = [];
  for (const line of ['Reading your meal', 'Looking at the whole plate', 'Naming the dish', 'Sizing up the portion', 'Adding up the protein']) {
    expect(text()).toContain(line);
    said.push(line);
    await after(duration.scanLine);
  }
  expect(new Set(said).size).toBe(5);
  await answered();
  expect(playHaptic).toHaveBeenCalledWith('log');
  expect(text()).toContain('Chicken curry');
  expect(screen.queryByTestId('reading-light')).toBeNull();
});

it('counts the answer up, once, and is right for a screen reader from the start', async () => {
  await snap();
  await answered();
  expect(screen.getByTestId('confirm-totals').props.accessibilityLabel).toBe('520 cal, 32g protein');
  expect(text()).not.toContain('| 520 |');
  expect(screen.getByTestId('confirm-glints')).toBeTruthy();
  await after(3_000);
  expect(text()).toContain('32g');
  expect(text()).toContain('520');
  await fireEvent.press(screen.getByTestId('size-bigger'));
  await after(3_000);
  expect(text()).toContain('40g');
  expect(text()).toContain('650');
});

it('says nothing about protein with Numbers off', async () => {
  await setNumbersOff(true, 'settings');
  await snap();
  for (let i = 0; i < 6; i++) {
    expect(text()).not.toContain('Adding up the protein');
    await after(duration.scanLine);
  }
  await answered();
  expect(text()).toContain('Chicken curry');
  expect(text()).not.toMatch(/protein|520|32g/i);
});

it('stands still with Reduce Motion: one line, gold corners, and the answer as it is', async () => {
  await setReduceMotion(true);
  await snap();
  expect(screen.queryByTestId('reading-light')).toBeNull();
  expect(screen.queryByTestId('reading-glints')).toBeNull();
  expect(screen.getByTestId('reading-corners')).toBeTruthy();
  await after(duration.scanLine * 3);
  expect(text()).toContain('Reading your meal');
  await answered();
  expect(text()).toContain('32g');
  expect(text()).toContain('520');
  expect(screen.queryByTestId('confirm-glints')).toBeNull();
});
