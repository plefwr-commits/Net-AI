import {
  cleanPhotos,
  FRESH_PHOTO_MS,
  joinPhotos,
  type MealPhoto,
  photoOfDish,
  photoOfMeal,
  photosByMonth,
  photoSlug,
  withLoggedMeal,
  withoutPhotos,
  withPhoto,
} from '@/photos/photoIndex.ts';

const photo = (id: string, over: Partial<MealPhoto> = {}): MealPhoto => ({
  id: `photo-${id}-0000`,
  mealId: `meal-${id}`,
  slug: 'chicken-bowl',
  name: 'Chicken bowl',
  at: '2026-12-02T18:00:00.000Z',
  ...over,
});
const a = photo('a', { at: '2026-12-03T18:00:00.000Z' });
const b = photo('b', { slug: 'oats', name: 'Oats' });

describe('the list of meal photos', () => {
  it('keeps one photo per meal, newest first, and says which files to delete', () => {
    const added = withPhoto([b], a);
    expect(added).toEqual({ photos: [a, b], gone: [] });
    const again = photo('c', { mealId: 'meal-a', at: a.at });
    expect(withPhoto([a, b], again)).toEqual({ photos: [again, b], gone: [a.id] });
    // Two dishes that aren't logged yet don't replace each other.
    const one = photo('d', { mealId: null });
    const two = photo('e', { mealId: null });
    expect(withPhoto([one], two).photos).toHaveLength(2);
  });

  it('puts a photo of an earlier day in its place, not on top', () => {
    const older = photo('o', { at: '2026-11-01T18:00:00.000Z' });
    expect(withPhoto([a, b], older).photos).toEqual([a, b, older]);
  });

  it('lets the oldest go when there are too many', () => {
    expect(withPhoto([a, b], photo('n', { at: '2026-12-04T18:00:00.000Z' }), 2)).toMatchObject({ gone: [b.id] });
    // Even when the new one is itself the oldest.
    const ancient = photo('x', { at: '2020-01-01T00:00:00.000Z' });
    expect(withPhoto([a, b], ancient, 2)).toEqual({ photos: [a, b], gone: [ancient.id] });
  });

  it('removes a meal, or everything', () => {
    expect(withoutPhotos([a, b], (p) => p.mealId === 'meal-a')).toEqual({ photos: [b], gone: [a.id] });
    expect(withoutPhotos([a, b], () => true)).toEqual({ photos: [], gone: [a.id, b.id] });
  });

  it("finds a meal's own photo first, then the newest one of the same dish", () => {
    expect(photoOfMeal([a, b], { id: 'meal-b', foodName: 'Chicken bowl' })).toBe(b);
    expect(photoOfMeal([a, b], { id: 'other', foodName: 'chicken BOWL' })).toBe(a);
    expect(photoOfMeal([a, b], { id: 'other', foodName: 'Ramen' })).toBeNull();
    const old = photo('old', { at: '2026-01-01T00:00:00.000Z' });
    expect(photoOfDish([a, old], 'Chicken bowl')).toBe(a);
    // A photo whose file is gone is passed over.
    expect(photoOfDish([a, old], 'Chicken bowl', (id) => id === a.id)).toBe(old);
  });

  it('never matches meals nobody named', () => {
    expect(photoSlug('Quick add')).toBeNull();
    expect(photoSlug('Registro rápido')).toBeNull();
    expect(photoOfDish([photo('q', { slug: null, name: 'Quick add' })], 'Quick add')).toBeNull();
  });

  it('gives a dish snapped in Chef mode to the meal it is logged as, soon after', () => {
    const cooked = photo('k', { mealId: null });
    const at = Date.parse(cooked.at);
    const logged = (ms: number) => ({ id: 'meal-k', foodName: 'Chicken bowl', loggedAt: new Date(at + ms).toISOString() });
    expect(withLoggedMeal([cooked], logged(60_000))).toEqual([{ ...cooked, mealId: 'meal-k' }]);
    const list = [cooked];
    expect(withLoggedMeal(list, logged(FRESH_PHOTO_MS + 1))).toBe(list);
    expect(withLoggedMeal(list, { ...logged(0), foodName: 'Ramen' })).toBe(list);
    expect(withLoggedMeal([a], logged(0))).toEqual([a]); // already a meal's
  });

  it('leaves out anything damaged, and any id that is not a plain file name', () => {
    expect(cleanPhotos([a, null, 4, { ...b, id: '../../secret' }, { ...b, at: 'soon' }, { ...b, name: 3 }, a])).toEqual([a]);
    expect(cleanPhotos('nope')).toEqual([]);
  });

  it("joins a guest's photos to the account they signed in to", () => {
    expect(joinPhotos([b], [a])).toEqual({ photos: [a, b], gone: [] });
    expect(joinPhotos([b], [a], 1)).toEqual({ photos: [a], gone: [b.id] });
  });

  it('groups the wall by month', () => {
    const nov = photo('nov', { at: '2026-11-09T18:00:00.000Z' });
    expect(photosByMonth([a, b, nov], (at) => at.slice(0, 10)).map((m) => [m.month, m.photos.length])).toEqual([
      ['2026-12', 2],
      ['2026-11', 1],
    ]);
  });
});
