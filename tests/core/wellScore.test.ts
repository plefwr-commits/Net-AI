import type { FeelGoodDay, FeelLevel } from '@core/feelGood.ts';
import type { MorningCheck, WellInput } from '@core/wellScore.ts';
import { restedDays, wellScore } from '@core/wellScore.ts';
import { addDays } from '@core/days.ts';
import type { KindDay } from '@core/kindness.ts';
import { type NutrientMeal, nutrientWeek } from '@core/nutrients.ts';
import type { BodyProfile, DayTotals } from '@core/types.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

const TODAY = '2026-12-02'; // a Wednesday
const FIBER = 28;
const body: BodyProfile = { goal: 'lose', sex: 'female', birthDate: '1996-06-15', heightCm: 165, weightKg: 70, pregnantOrBreastfeeding: false };
const AIM = 112; // 1.6 g a kilo
const ago = (n: number) => addDays(TODAY, -n);
const day = (date: string, proteinG: number, calories = 1500): DayTotals => ({ date, mealCount: 3, calories, proteinG, rewardProteinG: proteinG, swapsMade: 0, firstLogMinutes: 480 });
const feel = (date: string, sleep: FeelLevel, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date, sleep, energy: 3, mood: 3, calm: 3, gut: 3, craving: null, at: `${date}T14:00:00.000Z`, ...over });
const kind = (date: string, over: Partial<KindDay> = { breath: true }): KindDay => ({ date, kind: null, breath: false, note: null, ...over });
const morning = (date: string, over: Partial<MorningCheck> = {}): MorningCheck => ({ date, hours: 5, quality: 2, dayType: 'full', ...over });
const workout = (date: string, minutes: number, intensity: WorkoutRecord['intensity'] = 'moderate'): WorkoutRecord => ({ id: `${date}-${minutes}`, date, activity: 'walk', intensity, minutes, burnLow: 1, burnHigh: 3, burnLogged: 2, loggedAt: `${date}T15:00:00.000Z` }) as WorkoutRecord;
/** Lentils bring iron, yogurt calcium. */
const plate = (date: string, fiberG = FIBER, foodName = 'Lentil soup with yogurt'): NutrientMeal => ({ date, foodName, fiberG });
const input = ({ plates = [], ...over }: Partial<WellInput> & { plates?: NutrientMeal[] } = {}): WellInput => ({
  profile: body, today: TODAY, days: [], meals: [], workouts: [], timeZone: 'America/Chicago', focus: null, mornings: [], feels: [], kind: [], fiberTargetG: FIBER, expecting: false,
  week: nutrientWeek(plates, TODAY, FIBER), ...over,
});
const fill = (over: Parameters<typeof input>[0]) => Object.fromEntries(wellScore(input(over)).parts.map((p) => [p.key, p.fill]));
const five = [1, 2, 3, 4, 5].map(ago);
const full = { days: five.map((d) => day(d, AIM)), plates: five.map((d) => plate(d)), kind: five.map((d) => kind(d)), workouts: [workout(ago(2), 150)] };

describe('the Health score with the feel-good features on', () => {
  it('is five parts that count the same, and only one of them is protein', () => {
    const s = wellScore(input({ days: five.map((d) => day(d, AIM)) }));
    expect(s.parts.map((p) => p.key)).toEqual(['rest', 'nutrients', 'protein', 'moving', 'showingUp']);
    expect(s.score).toBe(40); // protein and logging, two of five
    expect(wellScore(input()).score).toBe(0);
  });

  it('is full with five good days out of seven', () => {
    expect(wellScore(input(full))).toMatchObject({ score: 100, label: 'thriving' });
    expect(wellScore(input({ ...full, days: full.days.slice(1) })).score).toBeLessThan(100);
  });

  it('counts a good night, a rest day or a minute for themselves as rest, once a day', () => {
    const rested = (over: Partial<WellInput>) => [...restedDays(input(over))].sort();
    expect(rested({ feels: [feel(ago(1), 4), feel(ago(2), 5), feel(ago(3), 3)] })).toEqual([ago(2), ago(1)]);
    expect(rested({ mornings: [morning(ago(1), { hours: 7 }), morning(ago(2), { quality: 4 }), morning(ago(3), { dayType: 'rest' }), morning(ago(4))] })).toEqual([ago(3), ago(2), ago(1)]);
    expect(rested({ kind: [kind(TODAY), kind(ago(1), { kind: 'tea' as KindDay['kind'] }), kind(ago(2), { note: 'Sun' })] })).toEqual([ago(2), ago(1), TODAY]);
    expect(rested({ feels: [feel(ago(1), 5)], mornings: [morning(ago(1), { hours: 8 })], kind: [kind(ago(1))] })).toEqual([ago(1)]);
    expect(rested({ kind: [kind(ago(7))] })).toEqual([]);
  });

  it('never takes anything away for a rough night, and a quiet minute fills it all the same', () => {
    const before = wellScore(input({ ...full, kind: full.kind.slice(0, 3) })).score;
    expect(wellScore(input({ ...full, kind: full.kind.slice(0, 3), feels: five.map((d) => feel(d, 1)), mornings: five.map((d) => morning(d, { hours: 3, quality: 1 })) })).score).toBe(before);
    expect(fill({ feels: five.map((d) => feel(d, 1)), kind: five.map((d) => kind(d)) }).rest).toBe(1);
  });

  it('adds up iron, calcium and fiber, a third each', () => {
    expect(fill({ plates: five.map((d) => plate(d, 0, 'Lentil soup')) }).nutrients).toBeCloseTo(1 / 3);
    expect(fill({ plates: five.map((d) => plate(d, FIBER / 2, 'Toast')) }).nutrients).toBeCloseTo(1 / 6);
    expect(fill({ plates: five.map((d) => plate(d)) }).nutrients).toBe(1);
  });

  it('never drops for logging today: breakfast only adds', () => {
    const week = { ...full, days: full.days.slice(0, 3), plates: full.plates.slice(0, 3) };
    const before = wellScore(input(week)).score;
    const after = wellScore(input({ ...week, days: [...week.days, day(TODAY, 8)], plates: [...week.plates, plate(TODAY, 2, 'Toast')] })).score;
    expect(after).toBeGreaterThan(before);
  });

  it('never rewards eating less: fewer calories with the same food scores the same', () => {
    expect(wellScore(input({ ...full, days: five.map((d) => day(d, AIM, 700)) })).score).toBe(wellScore(input(full)).score);
  });

  it('leaves moving out while pregnant or with a new baby', () => {
    const s = wellScore(input({ ...full, workouts: [], expecting: true }));
    expect(s.parts.map((p) => p.key)).toEqual(['rest', 'nutrients', 'protein', 'showingUp']);
    expect(s.score).toBe(100);
    for (const focus of ['strength', 'energy', 'health', 'confidence', 'performance'] as const) expect(wellScore(input({ ...full, workouts: [], expecting: true, focus })).next?.part).not.toBe('moving');
  });
});

describe('the one small thing', () => {
  const next = (over: Parameters<typeof input>[0]) => wellScore(input(over)).next;

  it('starts with a meal, then names the lowest part', () => {
    expect(next({})).toEqual({ part: 'showingUp' });
    expect(next({ ...full, kind: [] })).toEqual({ part: 'rest' });
    expect(next({ ...full, workouts: [] })).toEqual({ part: 'moving' });
    expect(next({ ...full, days: five.map((d) => day(d, 40)) })).toEqual({ part: 'protein' });
  });

  it('says which of the three to add, and not one they had today', () => {
    expect(next({ ...full, plates: five.map((d) => plate(d, FIBER, 'Lentil soup')) })).toEqual({ part: 'nutrients', nutrient: 'calcium' });
    expect(next({ ...full, plates: five.map((d) => plate(d, FIBER, 'Yogurt')) })).toEqual({ part: 'nutrients', nutrient: 'iron' });
    expect(next({ ...full, plates: five.map((d) => plate(d, 3)) })).toEqual({ part: 'nutrients', nutrient: 'fiber' });
    // Iron today already: calcium is next.
    expect(next({ ...full, plates: [plate(TODAY, FIBER, 'Lentil soup')] })).toEqual({ part: 'nutrients', nutrient: 'calcium' });
  });

  it("doesn't ask twice for what today already had", () => {
    expect(next({ ...full, kind: [kind(TODAY)] })).toBeNull();
    expect(next({ ...full, workouts: [workout(TODAY, 20)] })).toBeNull();
    // A rest day isn't a day to be sent for a walk.
    expect(next({ ...full, workouts: [], mornings: [morning(TODAY, { dayType: 'rest' })] })).toBeNull();
    expect(next(full)).toBeNull();
  });

  it('asks for rest on a hard day, whatever else is low, and then for nothing', () => {
    const hard = [feel(TODAY, 3, { mood: 1 })];
    expect(next({ feels: hard })).toEqual({ part: 'rest' });
    expect(next({ ...full, workouts: [], feels: hard })).toEqual({ part: 'rest' });
    expect(next({ feels: hard, kind: [kind(TODAY)] })).toBeNull();
  });

  it('breaks a tie with what matters most to them', () => {
    const one = { days: [day(ago(1), 0)] };
    expect(next({ ...one, focus: 'strength' })).toEqual({ part: 'protein' });
    expect(next({ ...one, focus: 'performance' })).toEqual({ part: 'moving' });
    expect(next({ ...one, focus: 'health' })).toEqual({ part: 'nutrients', nutrient: 'iron' });
    expect(next({ ...one, focus: 'energy' })).toEqual({ part: 'rest' });
    expect(next({ ...one, focus: null })).toEqual({ part: 'rest' });
  });
});
