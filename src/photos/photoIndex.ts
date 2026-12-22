// The list behind the meal photos on this phone: which photo belongs to which
// meal and which dish, newest first. Pure, so every rule here is tested. The
// pictures themselves are files (photoFiles), found by `id`.

import { dishSlug } from '@core/dishName.ts';

export interface MealPhoto {
  /** The picture's file name. */
  id: string;
  /** The meal it was taken for. Null for a dish snapped before it was logged (Chef mode). */
  mealId: string | null;
  /** The dish, so your own photo shows wherever that dish turns up. Null when the meal has no real name. */
  slug: string | null;
  name: string;
  /** When the meal was eaten. */
  at: string;
  /** Kept with the restaurant finish (freshen.ts), not as the camera took it. */
  fresh?: true;
}

/** The latest this many are kept; an older one makes room for a new one. */
export const PHOTOS_KEPT = 500;

/** A dish snapped in Chef mode belongs to the next meal of that name within this long. */
export const FRESH_PHOTO_MS = 3 * 60 * 60 * 1000;

/** Names the app gives a meal nobody named ("Quick add"): not a dish, so never matched. */
const NAMELESS = new Set(['quick-add', 'registro-rapido']);

export function photoSlug(name: string): string | null {
  const slug = dishSlug(name);
  return slug !== null && !NAMELESS.has(slug) ? slug : null;
}

function newestFirst(a: MealPhoto, b: MealPhoto): number {
  return a.at < b.at ? 1 : a.at > b.at ? -1 : 0;
}

/** What was saved on the phone, with anything damaged left out. */
export function cleanPhotos(value: unknown): MealPhoto[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: MealPhoto[] = [];
  for (const item of value as Partial<MealPhoto>[]) {
    // The id is a file name, so only the plain kind this app writes is accepted.
    if (typeof item !== 'object' || item === null || typeof item.id !== 'string' || !/^[a-z0-9-]{8,64}$/i.test(item.id) || seen.has(item.id)) continue;
    if (typeof item.name !== 'string' || typeof item.at !== 'string' || Number.isNaN(Date.parse(item.at))) continue;
    seen.add(item.id);
    out.push({
      id: item.id,
      mealId: typeof item.mealId === 'string' ? item.mealId : null,
      slug: typeof item.slug === 'string' ? item.slug : null,
      name: item.name,
      at: item.at,
      ...(item.fresh === true ? { fresh: true as const } : null),
    });
  }
  return out.sort(newestFirst);
}

export interface PhotoChange {
  photos: MealPhoto[];
  /** Photos no longer in the list: their files go too. */
  gone: string[];
}

/** Adds a photo. A meal has one photo, so a new one takes the old one's place. */
export function withPhoto(photos: readonly MealPhoto[], photo: MealPhoto, max: number = PHOTOS_KEPT): PhotoChange {
  const replaced = photos.filter((p) => p.id === photo.id || (photo.mealId !== null && p.mealId === photo.mealId));
  const kept = [photo, ...photos.filter((p) => !replaced.includes(p))].sort(newestFirst);
  const over = kept.slice(max);
  return { photos: kept.slice(0, max), gone: [...replaced, ...over].map((p) => p.id).filter((id) => id !== photo.id || over.includes(photo)) };
}

/** A kept photo's new look: the same meal and place in the list, with another picture. */
export function withNewLook(photos: readonly MealPhoto[], id: string, newId: string): PhotoChange {
  if (!photos.some((p) => p.id === id)) return { photos: [...photos], gone: [newId] };
  return { photos: photos.map((p) => (p.id === id ? { ...p, id: newId, fresh: true as const } : p)), gone: [id] };
}

export function withoutPhotos(photos: readonly MealPhoto[], drop: (photo: MealPhoto) => boolean): PhotoChange {
  return { photos: photos.filter((p) => !drop(p)), gone: photos.filter(drop).map((p) => p.id) };
}

/**
 * A dish snapped just before it was logged (Chef mode) belongs to that meal
 * from now on. The same list when there's nothing to match.
 */
export function withLoggedMeal(photos: readonly MealPhoto[], meal: { id: string; foodName: string; loggedAt: string }): readonly MealPhoto[] {
  const slug = photoSlug(meal.foodName);
  if (slug === null) return photos;
  const at = Date.parse(meal.loggedAt);
  const match = photos.find((p) => p.mealId === null && p.slug === slug && Math.abs(at - Date.parse(p.at)) <= FRESH_PHOTO_MS);
  return match ? photos.map((p) => (p === match ? { ...p, mealId: meal.id } : p)) : photos;
}

/** The newest photo of a dish. `missing` skips photos whose file is gone. */
export function photoOfDish(photos: readonly MealPhoto[], name: string, missing: (id: string) => boolean = () => false): MealPhoto | null {
  const slug = photoSlug(name);
  if (slug === null) return null;
  return photos.find((p) => p.slug === slug && !missing(p.id)) ?? null;
}

/** The photo taken for a meal, or else the newest one of the same dish. */
export function photoOfMeal(
  photos: readonly MealPhoto[],
  meal: { id: string; foodName: string },
  missing: (id: string) => boolean = () => false,
): MealPhoto | null {
  return photos.find((p) => p.mealId === meal.id && !missing(p.id)) ?? photoOfDish(photos, meal.foodName, missing);
}

/** A guest's photos join the account they signed in to. */
export function joinPhotos(theirs: readonly MealPhoto[], guests: readonly MealPhoto[], max: number = PHOTOS_KEPT): PhotoChange {
  const all = cleanPhotos([...theirs, ...guests]);
  return { photos: all.slice(0, max), gone: all.slice(max).map((p) => p.id) };
}

/** Photos by month ("2026-12"), newest first, for the wall. */
export function photosByMonth(photos: readonly MealPhoto[], dayOf: (at: string) => string): { month: string; photos: MealPhoto[] }[] {
  const months: { month: string; photos: MealPhoto[] }[] = [];
  for (const photo of photos) {
    const month = dayOf(photo.at).slice(0, 7);
    const last = months[months.length - 1];
    if (last?.month === month) last.photos.push(photo);
    else months.push({ month, photos: [photo] });
  }
  return months;
}
