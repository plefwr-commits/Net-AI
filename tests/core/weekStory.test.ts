// What Progress opens with: the one sentence, the numbers beside it, the next step.

import { addDays } from '@core/days.ts';
import type { FeelGoodDay, FeelGoodDim, FeelLevel } from '@core/feelGood.ts';
import { TIE_ORDER } from '@core/health.ts';
import type { KindDay } from '@core/kindness.ts';
import type { DayTotals } from '@core/types.ts';
import { alsoThisWeek, lowFeeling, type StepInput, type StoryInput, weekStep, weekStory } from '@core/weekStory.ts';

const T = '2026-12-02';
const ago = (n: number) => addDays(T, -n);
const eaten = (back: number, protein = 60): DayTotals => ({ date: ago(back), mealCount: 3, calories: 1800, proteinG: protein, rewardProteinG: protein, swapsMade: 0, firstLogMinutes: 480 });
const felt = (back: number, change: Partial<Record<FeelGoodDim, FeelLevel>> = {}): FeelGoodDay => ({ date: ago(back), sleep: 3, energy: 3, mood: 3, calm: 3, gut: 3, craving: null, at: `${ago(back)}T14:00:00.000Z`, ...change });
const row = (dim: FeelGoodDim, now: FeelLevel[], before: FeelLevel[] = []) => [...now.map((v, i) => felt(i, { [dim]: v })), ...before.map((v, i) => felt(i + 7, { [dim]: v }))];
const kind = (back: number): KindDay => ({ date: ago(back), kind: 'sun', breath: false, note: null });
const many = (...backs: number[]) => backs.map((b) => eaten(b));

const input = (over: Partial<StoryInput> = {}): StoryInput => ({
  today: T,
  since: ago(90),
  days: many(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13),
  proteinTargetG: 112,
  movedOn: new Set(),
  feels: null,
  kind: null,
  numbersOff: false,
  light: false,
  ...over,
});

describe('the sentence', () => {
  it('says a feeling that clearly went up, with both averages', () => {
    const story = weekStory(input({ feels: row('energy', [4, 4, 3, 4, 5, 4, 4], [3, 2, 3, 2, 3, 2, 3]) }));
    expect(story).toMatchObject({ key: 'better', dim: 'energy', now: 4, before: 2.6 });
    // Oldest first, ending today.
    expect(story).toHaveProperty('levels', [4, 4, 5, 4, 3, 4, 4]);
  });

  it('never compares a week that went down, one that is still low, or one with too few check-ins', () => {
    const down = weekStory(input({ feels: row('energy', [2, 3, 2, 3, 2, 3, 2], [4, 4, 4, 5, 4, 4, 4]) }));
    expect(down.key).toBe('logged');
    const stillLow = weekStory(input({ feels: row('gut', [3, 2, 2, 3, 2, 3, 2], [1, 1, 1, 1, 1, 1, 1]) }));
    expect(stillLow.key).toBe('logged');
    const few = weekStory(input({ feels: row('energy', [5, 5, 5], [2, 2, 2, 2]) }));
    expect(few.key).toBe('logged');
  });

  it('says a feeling that was good on five days or more', () => {
    expect(weekStory(input({ feels: row('sleep', [4, 5, 4, 3, 4, 4, 2]) }))).toMatchObject({ key: 'good', dim: 'sleep', n: 5 });
    expect(weekStory(input({ feels: row('sleep', [4, 5, 4, 3, 4, 3, 2]) })).key).toBe('logged');
  });

  it('is kind about a heavy week, and counts the days she looked after herself', () => {
    const feels = row('mood', [2, 2, 3, 1, 2], [4, 4, 4, 4]);
    expect(weekStory(input({ feels, days: many(1, 2, 20), kind: [kind(4)], movedOn: new Set([ago(1), ago(5)]) }))).toEqual({ key: 'heavy', until: ago(1), n: 4, on: [false, false, true, true, false, true, true] });
    // Protein is a number: it isn't what a heavy week is about.
    expect(weekStory(input({ feels, days: [eaten(20, 130)] }))).toMatchObject({ key: 'heavy', n: 0 });
  });

  it('says the thing done on most days, and lets news win', () => {
    const days = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((b) => eaten(b, b < 5 || (b > 6 && b < 12) ? 120 : 60));
    expect(weekStory(input({ days }))).toMatchObject({ key: 'protein', n: 5, more: 0 });
    const moved = new Set([0, 2, 4, 6, 9].map(ago));
    expect(weekStory(input({ days, movedOn: moved }))).toMatchObject({ key: 'moved', n: 4, more: 3, on: [true, false, true, false, true, false, true] });
    expect(weekStory(input({ days, kind: [kind(0), kind(1), kind(3)] }))).toMatchObject({ key: 'kind', n: 3, more: 3 });
  });

  it('never says a week had less than the one before', () => {
    const story = weekStory(input({ days: many(0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13) }));
    expect(story).toMatchObject({ key: 'logged', n: 5, more: 0 });
    // With nothing logged the week before, there's nothing fair to compare with.
    expect(weekStory(input({ days: many(3, 4, 5, 6, 20), since: ago(60) }))).toMatchObject({ key: 'logged', more: 0 });
  });

  it('keeps protein out of it with numbers off, and moving out of it while the days ran light', () => {
    const days = [0, 1, 2, 3, 4, 5, 6].map((b) => eaten(b, 130));
    expect(weekStory(input({ days, numbersOff: true })).key).toBe('logged');
    const movedOn = new Set([0, 1, 2, 3, 4, 5, 6].map(ago));
    expect(weekStory(input({ days: many(0, 1, 2, 3, 4), movedOn })).key).toBe('moved');
    expect(weekStory(input({ days: many(0, 1, 2, 3, 4), movedOn, light: true })).key).toBe('logged');
  });

  it('meets someone new where they are', () => {
    expect(weekStory(input({ since: T, days: many(0) }))).toEqual({ key: 'first', until: T, on: [false, false, false, false, false, false, true] });
    expect(weekStory(input({ since: ago(3), days: many(0, 1, 2, 3) }))).toMatchObject({ key: 'every', n: 4 });
    // Today isn't over, so it can't break it.
    expect(weekStory(input({ since: ago(3), days: many(1, 2, 3) }))).toMatchObject({ key: 'every', n: 3 });
    expect(weekStory(input({ since: ago(4), days: many(0, 1, 4) }))).toMatchObject({ key: 'logged', n: 3 });
  });

  it('welcomes someone back for a few days, and lets a quiet week be quiet', () => {
    expect(weekStory(input({ days: many(0, 9, 10) })).key).toBe('back');
    expect(weekStory(input({ days: many(0, 1, 2, 9, 10) })).key).toBe('back');
    expect(weekStory(input({ days: many(0, 1, 2, 3, 9, 10) })).key).toBe('logged');
    // Three days in between is a break; two is just life.
    expect(weekStory(input({ days: many(0, 4) })).key).toBe('back');
    expect(weekStory(input({ days: many(0, 3) })).key).toBe('logged');
    // A first meal long after making the account isn't coming back.
    expect(weekStory(input({ days: many(0) })).key).toBe('logged');
    expect(weekStory(input({ days: many(8, 9) }))).toEqual({ key: 'quiet' });
  });
});

describe('while today is still going', () => {
  const allButToday = Array.from({ length: 20 }, (_, i) => i + 1);

  it('never greets someone who logs every day with "6 of the last 7 days"', () => {
    const morning = weekStory(input({ days: many(...allButToday) }));
    expect(morning).toEqual({ key: 'logged', until: ago(1), on: Array(7).fill(true), n: 7, more: 0 });
    const afterBreakfast = weekStory(input({ days: many(0, ...allButToday) }));
    expect(afterBreakfast).toEqual({ key: 'logged', until: T, on: Array(7).fill(true), n: 7, more: 0 });
  });

  it('waits for a check-in the same way', () => {
    const slept = [1, 2, 3, 4, 5, 6, 7].map((b) => felt(b, { sleep: 5 }));
    expect(weekStory(input({ feels: slept }))).toMatchObject({ key: 'good', dim: 'sleep', until: ago(1), n: 7, levels: [5, 5, 5, 5, 5, 5, 5] });
    expect(weekStory(input({ feels: [felt(0, { sleep: 2 }), ...slept] }))).toMatchObject({ key: 'good', until: T, n: 6 });
  });

  it('gives each number beside the sentence its own seven days', () => {
    const about = input({ days: many(...allButToday), movedOn: new Set([ago(0), ago(3)]) });
    expect(alsoThisWeek({ ...about, flips: 0 }, { key: 'quiet' })).toEqual([
      { key: 'logged', n: 7 },
      { key: 'moved', n: 2 },
    ]);
  });
});

describe('comparing with the week before', () => {
  it('needs them to have been here for all of it', () => {
    const days = many(0, 1, 2, 3, 4, 5, 6, 7, 8);
    // Nine days in: the "week before" is only two days old, so seven isn't five more than anything.
    expect(weekStory(input({ days, since: ago(8) }))).toMatchObject({ key: 'logged', n: 7, more: 0 });
    expect(weekStory(input({ days, since: ago(12) }))).toMatchObject({ key: 'logged', more: 0 });
    expect(weekStory(input({ days, since: ago(13) }))).toMatchObject({ key: 'logged', more: 5 });
  });
});

describe('the numbers beside it', () => {
  it('leave out what the sentence says, zeros, and anything past three', () => {
    const about = input({ days: [0, 1, 2, 3, 4].map((b) => eaten(b, 120)), movedOn: new Set([ago(1), ago(2)]), kind: [kind(0)] });
    expect(alsoThisWeek({ ...about, flips: 2 }, { key: 'protein', until: T, on: [], n: 5, more: 0 })).toEqual([
      { key: 'logged', n: 5 },
      { key: 'moved', n: 2 },
      { key: 'kind', n: 1 },
    ]);
    expect(alsoThisWeek({ ...input({ days: many(0) }), flips: 0 }, { key: 'first', until: T, on: [] })).toEqual([]);
    expect(alsoThisWeek({ ...about, numbersOff: true, light: true, flips: 1 }, { key: 'quiet' }).map((a) => a.key)).toEqual(['logged', 'kind', 'flips']);
  });
});

describe('the next step', () => {
  const parts = { showingUp: 1, protein: 0.5, moving: 0.2, spread: 0.8 };
  const none = { showingUp: false, protein: false, moving: false, spread: false };
  const step = (over: Partial<StepInput> = {}): StepInput => ({ story: 'logged', light: false, numbersOff: false, test: null, low: null, next: { kind: 'plain', parts, order: TIE_ORDER.none, done: none }, ...over });

  it('is food first while the days ran light, whatever else is going on', () => {
    expect(weekStep(step({ light: true, story: 'heavy', test: 'ready', low: 'sleep' }))).toEqual({ key: 'eat' });
  });

  it('is about her in a heavy week, then about the test she started', () => {
    expect(weekStep(step({ story: 'heavy', test: 'ready' }))).toEqual({ key: 'why' });
    expect(weekStep(step({ test: 'ready', low: 'sleep' }))).toEqual({ key: 'seeTest' });
    expect(weekStep(step({ test: 'tick', low: 'sleep' }))).toEqual({ key: 'tick' });
    // One test at a time: a low feeling doesn't start another.
    expect(weekStep(step({ test: 'going', low: 'sleep' }))).toEqual({ key: 'moving' });
    expect(weekStep(step({ low: 'sleep' }))).toEqual({ key: 'change', dim: 'sleep' });
    expect(weekStep(step({ story: 'quiet', low: 'sleep' }))).toEqual({ key: 'log' });
  });

  it('agrees with the Health score, and never asks for what today already has', () => {
    expect(weekStep(step({ next: { kind: 'well', next: { part: 'nutrients', nutrient: 'iron' } } }))).toEqual({ key: 'nutrients', nutrient: 'iron' });
    expect(weekStep(step({ next: { kind: 'well', next: { part: 'showingUp' } } }))).toEqual({ key: 'log' });
    expect(weekStep(step({ next: { kind: 'well', next: null } }))).toEqual({ key: 'story' });
    const plain = (done: Partial<typeof none>, more = {}) => weekStep(step({ ...more, next: { kind: 'plain', parts, order: TIE_ORDER.none, done: { ...none, ...done } } }));
    expect(plain({})).toEqual({ key: 'moving' });
    expect(plain({ moving: true })).toEqual({ key: 'protein' });
    expect(plain({ moving: true, protein: true })).toEqual({ key: 'spread' });
    expect(plain({ moving: true, protein: true }, { numbersOff: true })).toEqual({ key: 'protein' });
    expect(plain({ moving: true, protein: true, spread: true })).toEqual({ key: 'story' });
  });

  it('only calls a feeling the hard part when it was low on enough days', () => {
    expect(lowFeeling(row('sleep', [2, 2, 3, 2]), T)).toBe('sleep');
    expect(lowFeeling(row('sleep', [1, 1, 1]), T)).toBeNull();
    expect(lowFeeling(row('sleep', [3, 3, 3, 3]), T)).toBeNull();
    // Last week's low nights are over.
    expect(lowFeeling(row('sleep', [4, 4, 4, 4, 4, 4, 4], [1, 1, 1, 1]), T)).toBeNull();
  });
});
