// The app's two looks: everyone starts in blush, men get the white marble once
// their profile is known, and anyone's own pick in Settings wins and stays.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { track } from '@/analytics/index.ts';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { AppLookPicker } from '@/screens/settings/AppLookPicker.tsx';
import { appLookStore, clearAppLook, followProfile, lookFor, pickLook, resetAppLookForTests, useAppLook } from '@/theme/appLook.ts';
import { colorMap, perLook } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, lookTokens, radius, tileFor, wornLook } from '@/theme/tokens.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(async () => {}), restore: jest.fn() }) }));

const KEY = 'net-ai/look/v1';
const kept = async () => JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as unknown;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  resetAppLookForTests();
});
afterAll(() => resetAppLookForTests());

describe('which look is on', () => {
  it('starts everyone in blush', () => {
    expect(appLookStore.get()).toEqual({ loaded: true, look: 'blush', from: 'start' });
    expect(color.background).toBe(lookTokens('blush').color.background);
  });

  it('gives men the white marble, and everyone else the blush', () => {
    expect(lookFor('male')).toBe('marble');
    expect(lookFor('female')).toBe('blush');
    expect(lookFor('prefer_not_to_say')).toBe('blush');
  });

  it('follows the profile once, and keeps that on the phone', async () => {
    await followProfile('male');
    expect(wornLook()).toBe('marble');
    expect(await kept()).toEqual({ look: 'marble', from: 'profile' });
    // Editing the profile later doesn't change the whole app under them.
    await followProfile('female');
    expect(wornLook()).toBe('marble');
  });

  it("never changes someone's own pick", async () => {
    await pickLook('blush');
    await followProfile('male');
    expect(wornLook()).toBe('blush');
    expect(await kept()).toEqual({ look: 'blush', from: 'picked' });
  });

  it('keeps a pick through sign out, and forgets one that came from a profile', async () => {
    await pickLook('marble');
    await clearAppLook({ erase: false });
    expect(wornLook()).toBe('marble');
    resetAppLookForTests();
    await followProfile('male');
    await clearAppLook({ erase: false });
    expect(appLookStore.get()).toEqual({ loaded: true, look: 'blush', from: 'start' });
    expect(await kept()).toBeNull();
  });

  it('forgets everything when the account is deleted', async () => {
    await pickLook('marble');
    await clearAppLook({ erase: true });
    expect(wornLook()).toBe('blush');
    expect(await kept()).toBeNull();
  });

  it('reads the look from last time, and shrugs off a broken one', async () => {
    const start = async (saved: string) => {
      await AsyncStorage.setItem(KEY, saved);
      let state: unknown;
      await jest.isolateModulesAsync(async () => {
        const storage = require('@react-native-async-storage/async-storage') as typeof AsyncStorage;
        await storage.setItem(KEY, saved);
        const fresh = require('@/theme/appLook.ts') as typeof import('@/theme/appLook.ts');
        expect(fresh.appLookStore.get().loaded).toBe(false);
        await fresh.loadAppLook();
        state = fresh.appLookStore.get();
      });
      return state;
    };
    expect(await start('{"look":"marble","from":"picked"}')).toEqual({ loaded: true, look: 'marble', from: 'picked' });
    expect(await start('{"look":"marble","from":"profile"}')).toEqual({ loaded: true, look: 'marble', from: 'profile' });
    expect(await start('{"look":"neon"}')).toEqual({ loaded: true, look: 'blush', from: 'start' });
    expect(await start('{nope')).toEqual({ loaded: true, look: 'blush', from: 'start' });
  });
});

describe('what follows the look', () => {
  it('changes styles, maps and lists of colors, wherever they were made', async () => {
    const styles = sheet(() => ({ card: { backgroundColor: color.surface, borderRadius: radius.lg } }));
    const map = colorMap(() => ({ a: color.chosen }));
    const list = perLook(() => [color.background]);
    const seen = () => ({ card: styles.card, a: map.a, list: list()[0] });
    const blush = seen();
    await act(async () => pickLook('marble'));
    expect(seen()).not.toEqual(blush);
    expect(seen().list).toBe(lookTokens('marble').color.background);
    await act(async () => pickLook('blush'));
    expect(seen()).toEqual(blush);
  });

  it('takes turns with the tile colors in blush, always the same for the same picture', async () => {
    const names = ['taco', 'bowl', 'egg', 'fish', 'pizza', 'soup', 'wrap', 'cake'];
    expect(new Set(names.map(tileFor)).size).toBeGreaterThan(1);
    expect(names.map(tileFor)).toEqual(names.map(tileFor));
    await act(async () => pickLook('marble'));
    expect(new Set(names.map(tileFor)).size).toBe(1);
  });
});

function App() {
  const { look } = useAppLook();
  return (
    <Screen key={look}>
      <ScreenHeader title="Look" line="A line under it" />
      <AppLookPicker />
    </Screen>
  );
}

describe('picking a look in Settings', () => {
  it('changes at once, says what it is, and tells no one', async () => {
    await render(<App />);
    expect(screen.getByTestId('app-look-blush').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('app-look-hint')).toHaveTextContent('Warm blush, soft corners and gold-line flowers.');
    await fireEvent.press(screen.getByTestId('app-look-marble'));
    expect(screen.getByTestId('app-look-marble').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('app-look-hint')).toHaveTextContent('Bright white marble and clean lines.');
    expect(await kept()).toEqual({ look: 'marble', from: 'picked' });
    expect(track).not.toHaveBeenCalled();
  });

  it('puts a flower in the corner in blush only, and never reads it out', async () => {
    await render(<App />);
    expect(screen.queryByTestId('corner-flower')).toBeNull();
    expect(screen.getByTestId('corner-flower', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('app-look-marble'));
    expect(screen.queryByTestId('corner-flower', { includeHiddenElements: true })).toBeNull();
  });
});
