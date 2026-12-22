// Your meal photos, kept only on this phone (or in this browser, on the web
// link). A photo is saved the moment its meal is logged, shows on that meal
// and on the same dish everywhere else, and goes when the meal is deleted.
// They are never uploaded to keep, never in a share picture, a report or a
// crew, and never counted in usage notes.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useEffect, useMemo } from 'react';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

// No extension on purpose: phones load photoFiles.native.ts.
import { photoFiles } from '@/photos/photoFiles';

import { cleanPhotos, joinPhotos, type MealPhoto, photoOfDish, photoOfMeal, photoSlug, type PhotoChange, withLoggedMeal, withoutPhotos, withPhoto } from './photoIndex.ts';

const KEY = 'net-ai/meal-photos/v1';
const key = (userId: string) => `${KEY}/${userId}`;

/** A picture just taken: small, in temporary storage, not kept yet. */
export interface SnappedPhoto {
  uri: string;
}

/** A kept photo that's ready to show. */
export interface ShownPhoto {
  id: string;
  uri: string;
}

interface PhotosState {
  userId: string | null;
  /** "Keep my meal photos": off means a photo is read and dropped. */
  keep: boolean;
  photos: readonly MealPhoto[];
  /** Addresses looked up so far; null when the picture's file is gone. */
  uris: Readonly<Record<string, string | null>>;
}

const EMPTY: PhotosState = { userId: null, keep: true, photos: [], uris: {} };

export const mealPhotosStore = createStore<PhotosState>(EMPTY);

function parse(raw: string | null): Pick<PhotosState, 'keep' | 'photos'> {
  if (raw) {
    try {
      const value = JSON.parse(raw) as { keep?: unknown; photos?: unknown };
      return { keep: value.keep !== false, photos: cleanPhotos(value.photos) };
    } catch {
      // Damaged: start again.
    }
  }
  return { keep: true, photos: [] };
}

let loading: Promise<void> | null = null;

export function loadMealPhotos(): Promise<void> {
  const userId = currentUserId();
  if (!userId || mealPhotosStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    mealPhotosStore.set({ userId, uris: {}, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function write(state: PhotosState): void {
  mealPhotosStore.set(state);
  if (state.userId) void AsyncStorage.setItem(key(state.userId), JSON.stringify({ keep: state.keep, photos: state.photos })).catch(() => {});
}

/** Saves a changed list and deletes the pictures that left it. */
function apply(change: PhotoChange): void {
  const state = mealPhotosStore.get();
  if (change.gone.length === 0 && change.photos.length === state.photos.length) return;
  const uris = { ...state.uris };
  for (const id of change.gone) delete uris[id];
  write({ ...state, photos: change.photos, uris });
  void photoFiles.remove(change.gone).catch(() => {});
}

/**
 * Keeps a snapped picture for a meal (or for a dish that isn't logged yet).
 * It shows at once; if the phone can't store it, it quietly goes again.
 */
export async function keepPhoto(snapped: SnappedPhoto, meal: { mealId: string | null; name: string; at?: string }): Promise<boolean> {
  const userId = currentUserId();
  if (userId && mealPhotosStore.get().userId !== userId) await loadMealPhotos();
  const state = mealPhotosStore.get();
  if (!userId || !state.keep) {
    photoFiles.dropTemp(snapped.uri);
    return false;
  }
  const id = randomUUID();
  const { uri, saved } = photoFiles.keep(id, snapped.uri);
  mealPhotosStore.set({ ...state, uris: { ...state.uris, [id]: uri } });
  apply(withPhoto(state.photos, { id, mealId: meal.mealId, slug: photoSlug(meal.name), name: meal.name, at: meal.at ?? new Date().toISOString() }));
  if (await saved) return true;
  removePhoto(id);
  return false;
}

/** The picture was never kept: throw it away. */
export function dropPhoto(snapped: SnappedPhoto): void {
  photoFiles.dropTemp(snapped.uri);
}

export function removePhoto(id: string): void {
  apply(withoutPhotos(mealPhotosStore.get().photos, (p) => p.id === id));
}

/** A deleted meal's photo goes with it. */
export function removeMealPhotos(mealId: string): void {
  apply(withoutPhotos(mealPhotosStore.get().photos, (p) => p.mealId === mealId));
}

export function removeAllPhotos(): void {
  apply(withoutPhotos(mealPhotosStore.get().photos, () => true));
}

export async function setKeepPhotos(keep: boolean): Promise<void> {
  await loadMealPhotos();
  write({ ...mealPhotosStore.get(), keep });
}

/** A dish snapped in Chef mode becomes the photo of the meal it's logged as. */
export function matchFreshPhoto(meal: { id: string; foodName: string; loggedAt: string }): void {
  const state = mealPhotosStore.get();
  const photos = withLoggedMeal(state.photos, meal);
  if (photos !== state.photos) write({ ...state, photos });
}

const looking = new Set<string>();

async function lookUp(id: string): Promise<void> {
  if (looking.has(id)) return;
  looking.add(id);
  try {
    const uri = await photoFiles.uri(id);
    mealPhotosStore.set((s) => ({ ...s, uris: { ...s.uris, [id]: uri } }));
  } catch {
    // Storage is busy or blocked: no photo this time, and it's asked again next time.
  } finally {
    looking.delete(id);
  }
}

function usePhotos(): PhotosState {
  const state = useStore(mealPhotosStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadMealPhotos();
  }, [userId]);
  return state.userId === userId && userId !== null ? state : EMPTY;
}

function useShown(photo: MealPhoto | null, state: PhotosState): ShownPhoto | null {
  const id = photo?.id ?? null;
  const uri = id === null ? null : state.uris[id];
  useEffect(() => {
    if (id !== null && uri === undefined) void lookUp(id);
  }, [id, uri]);
  return id !== null && uri ? { id, uri } : null;
}

/** The photo for a logged meal: its own, or your newest one of the same dish. */
export function useMealPhoto(meal: { id: string; foodName: string }): ShownPhoto | null {
  const state = usePhotos();
  return useShown(photoOfMeal(state.photos, meal, (id) => state.uris[id] === null), state);
}

/** Your newest photo of a dish. */
export function useDishPhoto(name: string): ShownPhoto | null {
  const state = usePhotos();
  return useShown(photoOfDish(state.photos, name, (id) => state.uris[id] === null), state);
}

/** One photo from the wall. */
export function usePhoto(photo: MealPhoto): ShownPhoto | null {
  return useShown(photo, usePhotos());
}

/** Every photo, newest first, and whether new ones are kept. */
export function useMealPhotos(): { ready: boolean; keep: boolean; photos: readonly MealPhoto[] } {
  const { userId, keep, photos, uris } = usePhotos();
  return useMemo(() => ({ ready: userId !== null, keep, photos: photos.filter((p) => uris[p.id] !== null) }), [userId, keep, photos, uris]);
}

/** A guest signed in to an account: their photos come along. */
export async function moveMealPhotos(guestId: string, userId: string): Promise<void> {
  const guest = parse(await AsyncStorage.getItem(key(guestId)).catch(() => null));
  const theirs = parse(await AsyncStorage.getItem(key(userId)).catch(() => null));
  const { photos, gone } = joinPhotos(theirs.photos, guest.photos);
  if (guest.photos.length > 0 || !guest.keep) {
    await AsyncStorage.setItem(key(userId), JSON.stringify({ keep: theirs.keep && guest.keep, photos })).catch(() => {});
  }
  await AsyncStorage.removeItem(key(guestId)).catch(() => {});
  await photoFiles.remove(gone).catch(() => {});
  mealPhotosStore.set(EMPTY);
  await loadMealPhotos();
}

/** Sign out hides them (they're back at the next sign-in); Delete account erases every picture. */
export async function clearMealPhotos(userId: string | null, options: { erase: boolean }): Promise<void> {
  mealPhotosStore.set(EMPTY);
  if (!userId || !options.erase) return;
  const { photos } = parse(await AsyncStorage.getItem(key(userId)).catch(() => null));
  await photoFiles.remove(photos.map((p) => p.id)).catch(() => {});
  await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
