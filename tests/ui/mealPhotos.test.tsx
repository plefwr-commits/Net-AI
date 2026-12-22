import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Image } from 'react-native';

import { sessionStore } from '@/auth/session.ts';
import { deleteMeal, logMeal } from '@/meals/mealActions.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { clearMealPhotos, keepPhoto, loadMealPhotos, mealPhotosStore, moveMealPhotos, setFreshLight, setKeepPhotos } from '@/photos/mealPhotos.ts';
import { MealRow } from '@/screens/home/MealRow.tsx';
import { PortionSheet } from '@/screens/home/PortionSheet.tsx';
import { PhotoScreen } from '@/screens/photos/PhotoScreen.tsx';
import { PhotosScreen } from '@/screens/photos/PhotosScreen.tsx';
import { PlatesEntry } from '@/screens/photos/PlatesEntry.tsx';
import { SnapScreen } from '@/screens/photos/SnapScreen.tsx';

import { meal, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';
import { photoFolder } from './photoFilesMock.ts';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), setParams: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useRouter: () => router, useLocalSearchParams: () => mockParams, Redirect: () => null, Slot: () => null };
});
jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  const CameraView = React.forwardRef(function CameraView(props: Record<string, unknown>, ref: unknown) {
    React.useImperativeHandle(ref, () => ({ takePictureAsync: async () => ({ uri: 'file:///big.jpg', width: 4032, height: 3024 }) }));
    const ready = React.useEffectEvent(() => (props.onCameraReady as (() => void) | undefined)?.());
    React.useEffect(() => {
      ready();
    }, []);
    return React.createElement(View, { testID: 'camera' });
  });
  return { CameraView, useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()] };
});
jest.mock('@/log/api.ts', () => ({ preparePhoto: jest.fn(async () => ({ base64: '/9j/', uri: 'file:///small.jpg' })) }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const photos = () => mealPhotosStore.get().photos;
const stored = async (userId: string) => JSON.parse((await AsyncStorage.getItem(`net-ai/meal-photos/v1/${userId}`)) ?? 'null');
let outbox: Outbox;

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockParams = {};
  photoFolder.reset();
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  await clearMealPhotos(null, { erase: false });
  await loadMealPhotos();
});

const input = { foodName: 'Chicken bowl', portion: '1 bowl', servings: 1, caloriesPerServing: 600, proteinGPerServing: 40, isEstimate: true, source: 'photo' as const };

describe('keeping a photo', () => {
  it('keeps it on the phone with its meal, and remembers it after a restart', async () => {
    const logged = logMeal(input);
    if (!logged) throw new Error('not logged');
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: logged.id, name: logged.foodName, at: logged.loggedAt });
    expect(photos()).toEqual([expect.objectContaining({ mealId: logged.id, slug: 'chicken-bowl', name: 'Chicken bowl' })]);
    expect([...photoFolder.kept.values()]).toEqual(['file:///small.jpg']);
    // Only the list is written: never the picture or where it is.
    expect(JSON.stringify(await stored('user-1'))).not.toMatch(/file:|base64|9j/);
    mealPhotosStore.set({ userId: null, keep: true, fresh: true, photos: [], uris: {} });
    await loadMealPhotos();
    expect(photos()).toHaveLength(1);
  });

  it('never sends a photo with the meal', async () => {
    const logged = logMeal(input);
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: logged?.id ?? '', name: 'Chicken bowl' });
    expect(JSON.stringify(outbox.ops())).not.toMatch(/file:|photoId|small\.jpg/);
  });

  it('goes when its meal is deleted', async () => {
    const logged = logMeal(input);
    if (!logged) throw new Error('not logged');
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: logged.id, name: logged.foodName });
    deleteMeal(logged.id);
    await settle();
    expect(photos()).toEqual([]);
    expect(photoFolder.kept.size).toBe(0);
  });

  it('is read and dropped when photos are switched off', async () => {
    await setKeepPhotos(false);
    expect(await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats' })).toBe(false);
    expect(photoFolder.dropped).toEqual(['file:///small.jpg']);
    expect(photos()).toEqual([]);
    expect((await stored('user-1')).keep).toBe(false);
  });

  it('quietly goes again when the phone cannot store it', async () => {
    photoFolder.full = true;
    expect(await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats' })).toBe(false);
    expect(photos()).toEqual([]);
  });

  it('gives a dish snapped in Chef mode to the meal it is logged as', async () => {
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: null, name: 'Chicken bowl' });
    const logged = logMeal(input);
    expect(photos()[0].mealId).toBe(logged?.id);
  });
});

describe('fresh light', () => {
  const both = { uri: 'file:///small.jpg', fresh: 'file:///fresh.jpg' };

  it('keeps the relit picture, and throws away the other look', async () => {
    await keepPhoto(both, { mealId: 'm', name: 'Oats' });
    expect([...photoFolder.kept.values()]).toEqual(['file:///fresh.jpg']);
    expect(photoFolder.dropped).toEqual(['file:///small.jpg']);
    expect(photos()[0].fresh).toBe(true);
  });

  it('keeps it as the camera took it when switched off, and remembers that', async () => {
    await setFreshLight(false);
    await keepPhoto(both, { mealId: 'm', name: 'Oats' });
    expect([...photoFolder.kept.values()]).toEqual(['file:///small.jpg']);
    expect(photoFolder.dropped).toEqual(['file:///fresh.jpg']);
    expect(photos()[0].fresh).toBeUndefined();
    expect((await stored('user-1')).fresh).toBe(false);
  });

  it('drops both looks when photos are switched off', async () => {
    await setKeepPhotos(false);
    await keepPhoto(both, { mealId: 'm', name: 'Oats' });
    expect(photoFolder.dropped).toEqual(['file:///small.jpg', 'file:///fresh.jpg']);
  });
});

describe('accounts', () => {
  it('hides photos at sign out, and erases every one with the account', async () => {
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats' });
    await clearMealPhotos('user-1', { erase: false });
    expect(photos()).toEqual([]);
    expect(photoFolder.kept.size).toBe(1);
    await clearMealPhotos('user-1', { erase: true });
    expect(photoFolder.kept.size).toBe(0);
    expect(await stored('user-1')).toBeNull();
  });

  it("brings a guest's photos to the account they join", async () => {
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats' });
    sessionStore.set({ status: 'ready', userId: 'user-2', isGuest: false });
    await moveMealPhotos('user-1', 'user-2');
    expect(photos()).toEqual([expect.objectContaining({ name: 'Oats' })]);
    expect(await stored('user-1')).toBeNull();
    expect(photoFolder.kept.size).toBe(1);
  });
});

describe('showing photos', () => {
  const row = (m: ReturnType<typeof meal>) => <MealRow meal={m} status="saved" onEdit={jest.fn()} onDelete={jest.fn()} onRetry={jest.fn()} />;

  it("starts a meal's row with its photo, which opens big", async () => {
    const m = meal({ foodName: 'Chicken bowl' });
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: m.id, name: m.foodName });
    const id = photos()[0].id;
    await render(row(m));
    expect(screen.getByTestId(`meal-photo-${m.id}`, { includeHiddenElements: true }).props.source).toEqual({ uri: `file:///kept/${id}.jpg` });
    await fireEvent.press(screen.getByTestId(`meal-photo-${m.id}-open`, { includeHiddenElements: true }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/photo', params: { id } });
  });

  it('opens the meal when its name is tapped', async () => {
    const m = meal({ foodName: 'Ramen' });
    const onEdit = jest.fn();
    await render(<MealRow meal={m} status="saved" onEdit={onEdit} onDelete={jest.fn()} onRetry={jest.fn()} />);
    await fireEvent.press(screen.getByTestId(`meal-open-${m.id}`, { includeHiddenElements: true }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('shows the same dish from before, and an icon for a dish never snapped', async () => {
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'yesterday', name: 'Chicken bowl' });
    const again = meal({ foodName: 'chicken bowl' });
    const other = meal({ foodName: 'Ramen' });
    await render(
      <>
        {row(again)}
        {row(other)}
      </>,
    );
    expect(screen.getByTestId(`meal-photo-${again.id}`, { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId(`meal-photo-${other.id}`, { includeHiddenElements: true })).toBeNull();
  });

  it('offers a photo for a meal without one, from its portion sheet', async () => {
    const m = meal({ foodName: 'Ramen' });
    await render(<PortionSheet meal={m} onPick={jest.fn()} onClose={jest.fn()} />);
    expect(text()).toContain('Add a photo');
    await fireEvent.press(screen.getByTestId('portion-snap'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/snap', params: { meal: m.id, name: 'Ramen', at: m.loggedAt } });
  });
});

describe('Snap your plate', () => {
  it('snaps, shows it, and keeps it only on a tap', async () => {
    mockParams = { meal: 'meal-9', name: 'Ramen', at: '2026-12-02T18:00:00.000Z' };
    await render(<SnapScreen />);
    expect(text()).toContain('It stays on this phone, and no AI looks at it.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('photo-snap'));
    await settle();
    expect(screen.getByTestId('snap-still').props.source).toEqual({ uri: 'file:///small.jpg' });
    expect(photoFolder.dropped).toEqual(['file:///big.jpg']); // the full-size original
    expect(photos()).toEqual([]);
    await fireEvent.press(screen.getByTestId('photo-keep'));
    expect(photos()).toEqual([expect.objectContaining({ mealId: 'meal-9', name: 'Ramen', at: '2026-12-02T18:00:00.000Z' })]);
    expect(router.back).toHaveBeenCalled();
  });

  it('lights the photo up, and the chip switches the look', async () => {
    photoFolder.fresh = 'file:///fresh.jpg';
    mockParams = { meal: 'meal-9', name: 'Ramen' };
    await render(<SnapScreen />);
    await fireEvent.press(screen.getByTestId('photo-snap'));
    await settle();
    expect(screen.getByTestId('snap-fresh').props.source).toEqual({ uri: 'file:///fresh.jpg' });
    await fireEvent.press(screen.getByTestId('snap-light'));
    await settle();
    expect(screen.queryByTestId('snap-fresh')).toBeNull();
    await fireEvent.press(screen.getByTestId('snap-light'));
    await settle();
    await fireEvent.press(screen.getByTestId('photo-keep'));
    expect([...photoFolder.kept.values()]).toEqual(['file:///fresh.jpg']);
  });

  it('throws away a photo that is taken again or left behind', async () => {
    mockParams = { name: 'Ramen' };
    const view = await render(<SnapScreen />);
    await fireEvent.press(screen.getByTestId('photo-snap'));
    await settle();
    await fireEvent.press(screen.getByTestId('photo-again'));
    expect(photoFolder.dropped).toContain('file:///small.jpg');
    await view.unmount();
    expect(photos()).toEqual([]);
  });
});

describe('Your plates', () => {
  it('starts empty, with one way in', async () => {
    await render(<PhotosScreen />);
    expect(text()).toContain('Your wall starts with one plate');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('photos-snap'));
    expect(router.push).toHaveBeenCalledWith('/log');
  });

  it('shows every plate by month, and deletes them all on a second tap', async () => {
    for (const [name, at] of [['Oats', '2026-11-02T15:00:00.000Z'], ['Ramen', '2026-12-02T18:00:00.000Z']]) await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: name, name, at });
    await render(<PhotosScreen />);
    expect(text()).toContain('December 2026');
    expect(text()).toContain('November 2026');
    await fireEvent.press(screen.getByTestId(`photo-cell-${photos()[0].id}`));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/photo', params: { id: photos()[0].id } });
    await fireEvent.press(screen.getByTestId('photos-delete-all'));
    expect(text()).toContain('Tap again to delete 2 photos');
    expect(photos()).toHaveLength(2);
    await fireEvent.press(screen.getByTestId('photos-delete-all'));
    await settle();
    expect(photos()).toEqual([]);
    expect(photoFolder.kept.size).toBe(0);
  });

  it('stops keeping photos with one switch', async () => {
    await render(<PhotosScreen />);
    await fireEvent.press(screen.getByTestId('photos-keep'));
    await settle();
    expect(mealPhotosStore.get().keep).toBe(false);
  });

  it('is a plain row on Progress until there is a photo, then the latest few', async () => {
    const view = await render(<PlatesEntry />);
    expect(text()).toContain('Snap a meal and it shows up here.');
    await view.unmount();
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats' });
    await render(<PlatesEntry />);
    expect(text()).toContain('1 photo, only on this phone');
    await fireEvent.press(screen.getByTestId('open-photos'));
    expect(router.push).toHaveBeenCalledWith('/photos');
  });
});

describe('One photo', () => {
  beforeEach(() => {
    jest.spyOn(Image, 'getSize').mockImplementation(((_uri: string, done: (w: number, h: number) => void) => done(900, 1200)) as typeof Image.getSize);
  });

  it('shows an older photo in fresh light first, and swaps it only on Keep it', async () => {
    photoFolder.fresh = 'file:///fresh.jpg';
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats' });
    const before = photos()[0];
    mockParams = { id: before.id };
    await render(<PhotoScreen />);
    await settle();
    await fireEvent.press(screen.getByTestId('photo-relight'));
    await settle();
    expect(screen.getByTestId('photo-relit').props.source).toEqual({ uri: 'file:///fresh.jpg' });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    // Leaving it changes nothing.
    await fireEvent.press(screen.getByTestId('photo-relight-leave'));
    expect(photoFolder.dropped).toEqual(['file:///fresh.jpg']);
    expect(photos()).toEqual([before]);
    await fireEvent.press(screen.getByTestId('photo-relight'));
    await settle();
    await fireEvent.press(screen.getByTestId('photo-relight-keep'));
    await settle();
    expect(photos()).toEqual([{ ...before, id: expect.not.stringMatching(before.id), fresh: true }]);
    expect([...photoFolder.kept.values()]).toEqual(['file:///fresh.jpg']);
    expect(router.setParams).toHaveBeenCalledWith({ id: photos()[0].id });
  });

  it('says so when a photo cannot be relit, and leaves it alone', async () => {
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats' });
    mockParams = { id: photos()[0].id };
    await render(<PhotoScreen />);
    await settle();
    await fireEvent.press(screen.getByTestId('photo-relight'));
    await settle();
    expect(text()).toContain('This one stays as it is.');
    expect(photoFolder.kept.size).toBe(1);
  });

  it('names the dish and the day, and deletes only on a second tap', async () => {
    await keepPhoto({ uri: 'file:///small.jpg' }, { mealId: 'm', name: 'Oats', at: '2026-12-02T18:00:00.000Z' });
    mockParams = { id: photos()[0].id };
    await render(<PhotoScreen />);
    await settle();
    expect(screen.getByTestId('photo-title')).toHaveTextContent('Oats');
    expect(text()).toContain('Wednesday, December 2');
    await fireEvent.press(screen.getByTestId('photo-delete'));
    expect(photos()).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('photo-delete'));
    await settle();
    expect(photos()).toEqual([]);
    expect(router.back).toHaveBeenCalled();
  });
});
