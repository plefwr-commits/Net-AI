import { addDays } from '@core/days.ts';
import type { FeelGoodDay, FeelLevel } from '@core/feelGood.ts';
import {
  BREATH_PACE,
  BREATH_READY,
  BREATHS,
  BREATHS_COUNT,
  type BreathPace,
  bloomOf,
  bouquetOf,
  breathAt,
  breathRounds,
  cleanKindDay,
  cleanNote,
  EVENING_FROM,
  goodThingBack,
  goodThings,
  hardDay,
  KIND_KEEP_DAYS,
  KIND_KEYS,
  KIND_THINGS,
  type KindDay,
  kindDay,
  type KindKey,
  kindLately,
  kindThing,
  NOTE_MAX,
  pastBouquets,
  withKindDay,
} from '@core/kindness.ts';

import { bouquetDrawing } from '@/art/flowers.ts';
import { kindCopy } from '@/copy/kindCopy.ts';
import { kindCopyEs } from '@/copy/es/kindCopy.ts';

const TODAY = '2026-12-03'; // a Thursday
const feel = (over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: TODAY, sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${TODAY}T15:00:00.000Z`, ...over });
const did = (date: string, over: Partial<KindDay> = {}): KindDay => ({ date, kind: null, breath: false, note: null, ...over });
const NOON = 12 * 60;
const pick = (over: Partial<Parameters<typeof kindThing>[0]> = {}) => kindThing({ day: null, minutes: NOON, dayNumber: 100, turn: 0, lately: [], ...over });
const rule = (k: KindKey) => KIND_THINGS[k] as { for: readonly string[]; when?: 'day' | 'evening' };

describe('one kind thing', () => {
  it('has words for every one, in both languages, and never asks anyone to eat less or change how they look', () => {
    for (const copy of [kindCopy, kindCopyEs]) {
      expect(Object.keys(copy.things).sort()).toEqual([...KIND_KEYS].sort());
      expect(JSON.stringify(copy.things)).not.toMatch(/calor|weight|peso|diet|skinny|slim|burn|quema|makeup|maquillaje|fasting|ayun/i);
    }
  });

  it('stays the same all day, moves on when asked, and comes back around', () => {
    expect(pick()).toBe(pick());
    const all = KIND_KEYS.filter((k) => rule(k).when !== 'evening');
    const seen = Array.from({ length: all.length }, (_, turn) => pick({ turn }));
    expect([...seen].sort()).toEqual([...all].sort());
    expect(pick({ turn: all.length })).toBe(seen[0]);
  });

  it('starts somewhere new each day', () => {
    for (let n = 100; n < 130; n += 1) expect(pick({ dayNumber: n })).not.toBe(pick({ dayNumber: n + 1 }));
  });

  it('keeps daylight ideas for the day and evening ideas for the evening', () => {
    for (let n = 0; n < 60; n += 1) {
      expect(rule(pick({ dayNumber: n })).when).not.toBe('evening');
      expect(rule(pick({ dayNumber: n, minutes: EVENING_FROM })).when).not.toBe('day');
      // 1am is still the evening of the same app day.
      expect(rule(pick({ dayNumber: n, minutes: 25 * 60 })).when).not.toBe('day');
    }
  });

  it('answers a low answer first, whatever it was', () => {
    for (const need of ['sleep', 'energy', 'mood', 'calm', 'gut'] as const) {
      for (const minutes of [NOON, 20 * 60]) {
        for (let n = 0; n < 30; n += 1) expect(rule(pick({ day: feel({ [need]: 2 as FeelLevel }), dayNumber: n, minutes })).for).toContain(need);
      }
    }
  });

  it('lets what they did this week rest', () => {
    const first = pick();
    expect(pick({ lately: [first] })).not.toBe(first);
    expect(kindLately([did(TODAY, { kind: 'song' }), did('2026-12-01', { kind: 'walk' }), did('2026-11-20', { kind: 'help' })], TODAY)).toEqual(['walk']);
  });
});

describe('breathing with the flower', () => {
  const paces = Object.keys(BREATH_PACE) as BreathPace[];

  it('always breathes out longer than in', () => {
    for (const pace of paces) expect(BREATH_PACE[pace].out).toBeGreaterThan(BREATH_PACE[pace].in);
  });

  it('takes about 30 seconds, 2 minutes and 3 minutes at either pace', () => {
    const seconds = (kind: (typeof BREATHS)[number], pace: BreathPace) => breathRounds(kind, pace) * (BREATH_PACE[pace].in + BREATH_PACE[pace].out);
    expect(BREATHS.map((b) => seconds(b, 'usual'))).toEqual([30, 120, 180]);
    expect(seconds('settle', 'short')).toBeGreaterThan(115);
    expect(seconds('settle', 'short')).toBeLessThan(125);
    expect(seconds('sleep', 'short')).toBeGreaterThan(175);
    expect(seconds('sleep', 'short')).toBeLessThan(185);
    for (const pace of paces) expect(breathRounds('quick', pace)).toBe(BREATHS_COUNT);
  });

  it('goes from ready, to in and out, to done, with no hold in between', () => {
    const phases = Array.from({ length: BREATH_READY + 31 }, (_, s) => breathAt(s, 'quick', 'usual'));
    expect(phases[0]).toEqual({ phase: 'ready', count: 1, round: 1, rounds: 3 });
    expect(phases.slice(BREATH_READY, BREATH_READY + 10).map((p) => `${p.phase} ${p.count}`)).toEqual(['in 1', 'in 2', 'in 3', 'in 4', 'out 1', 'out 2', 'out 3', 'out 4', 'out 5', 'out 6']);
    expect(phases[BREATH_READY + 10]).toMatchObject({ phase: 'in', count: 1, round: 2 });
    expect(phases[BREATH_READY + 29]).toMatchObject({ phase: 'out', count: 6, round: 3 });
    expect(phases[BREATH_READY + 30]).toMatchObject({ phase: 'done', round: 3 });
    expect(new Set(phases.map((p) => p.phase))).toEqual(new Set(['ready', 'in', 'out', 'done']));
  });
});

describe('the days, the good things and the bouquet', () => {
  it('reads back only real days with something in them', () => {
    expect(cleanKindDay({ date: TODAY, kind: 'song', breath: true, note: '  so   good ' })).toEqual({ date: TODAY, kind: 'song', breath: true, note: 'so good' });
    for (const raw of [null, 'x', {}, { date: 'soon', breath: true }, { date: '2026-02-31', breath: true }, { date: TODAY }, { date: TODAY, kind: 'toString' }]) expect(cleanKindDay(raw)).toBeNull();
    expect(cleanNote('a'.repeat(500))).toHaveLength(NOTE_MAX);
    expect(cleanNote('   ')).toBeNull();
  });

  it('adds to a day, drops an empty one, keeps a year, newest first', () => {
    let days = withKindDay([], '2026-12-01', { note: 'Rain on the window' }, TODAY);
    days = withKindDay(days, TODAY, { kind: 'song' }, TODAY);
    days = withKindDay(days, TODAY, { breath: true }, TODAY);
    expect(days).toEqual([did(TODAY, { kind: 'song', breath: true }), did('2026-12-01', { note: 'Rain on the window' })]);
    expect(withKindDay(days, '2026-12-01', { note: null }, TODAY).map((d) => d.date)).toEqual([TODAY]);
    expect(kindDay(days, '2026-11-11')).toEqual(did('2026-11-11'));
    const old = addDays(TODAY, -KIND_KEEP_DAYS - 1);
    expect(withKindDay([did(old, { breath: true })], TODAY, { breath: true }, TODAY).map((d) => d.date)).toEqual([TODAY]);
  });

  it('grows one flower a day, Monday first, and keeps earlier bouquets that have any', () => {
    expect([did(TODAY, { kind: 'song', breath: true, note: 'x' }), did(TODAY, { breath: true, note: 'x' }), did(TODAY, { note: 'x' }), did(TODAY)].map(bloomOf)).toEqual(['peony', 'daisy', 'tulip', null]);
    const days = [did(TODAY, { kind: 'song' }), did('2026-11-30', { note: 'x' }), did('2026-11-29', { breath: true }), did('2026-11-10', { kind: 'walk' })];
    expect(bouquetOf(days, '2026-11-30')).toEqual({ week: '2026-11-30', blooms: ['tulip', 'peony'] });
    expect(pastBouquets(days, TODAY, 4)).toEqual([
      { week: '2026-11-23', blooms: ['daisy'] },
      { week: '2026-11-09', blooms: ['peony'] },
    ]);
    expect(pastBouquets(days, TODAY, 1)).toHaveLength(1);
    expect(pastBouquets([], TODAY, 4)).toEqual([]);
  });

  it('brings a good thing back only on a hard day, only an earlier one, the same all day', () => {
    const days = [did(TODAY, { note: 'today' }), did('2026-12-01', { note: 'one' }), did('2026-11-20', { note: 'two' })];
    expect(goodThings(days).map((d) => d.note)).toEqual(['today', 'one', 'two']);
    expect([feel(), feel({ mood: 2 }), feel({ calm: 1 }), feel({ gut: 1, sleep: 1 }), null].map(hardDay)).toEqual([false, true, true, false, false]);
    expect(goodThingBack(days, feel(), TODAY)).toBeNull();
    expect(goodThingBack(days, null, TODAY)).toBeNull();
    const back = goodThingBack(days, feel({ mood: 1 }), TODAY);
    expect(['one', 'two']).toContain(back?.note);
    expect(goodThingBack(days, feel({ calm: 2 }), TODAY)).toEqual(back);
    expect(goodThingBack([days[0]], feel({ mood: 1 }), TODAY)).toBeNull();
  });

  it('draws every bouquet from none to seven flowers inside its frame', () => {
    const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (let n = 0; n <= 7; n += 1) {
      for (const bloom of ['peony', 'daisy', 'tulip'] as const) {
        const drawing = bouquetDrawing(Array.from({ length: n }, () => bloom));
        expect(drawing.blooms).toHaveLength(n);
        expect(JSON.stringify(drawing)).not.toMatch(/NaN|undefined|null/);
        // Petals are drawn with absolute points; a circle's own commands are relative.
        for (const part of drawing.blooms.flat().filter((p) => p.paint !== 'eye')) for (const v of numbers(part.d)) expect(v > -4 && v < 164).toBe(true);
      }
    }
  });
});
