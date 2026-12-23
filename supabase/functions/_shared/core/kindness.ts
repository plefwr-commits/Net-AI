// Women part 2: small kindnesses. One kind thing a day to do for yourself, a
// slow breath with a flower that opens and closes, and one good thing to write
// down and read again on a hard day. Each day with any of them puts a flower in
// that week's bouquet.
//
// Nothing here is a streak: a day without a flower is just a day. No kind thing
// is about eating less, weight or looks. Breathing never asks anyone to hold a breath,
// and it promises nothing beyond a quiet minute. Pure; the phone keeps it all on
// the phone and sends none of it anywhere.

import { addDays, dayNumber, isValidLocalDate, weekStart } from './days.ts';
import type { FeelGoodDay } from './feelGood.ts';
import type { LocalDate } from './types.ts';

// ---------- one kind thing

/** The check-in's answers a kind thing can help with. */
export type KindNeed = 'sleep' | 'energy' | 'mood' | 'calm' | 'gut';

interface KindRule {
  /** The answers it helps with most. */
  for: readonly KindNeed[];
  /** Only while it's light out, or only in the evening. */
  when?: 'day' | 'evening';
}

/** Every kind thing there is; its words are in the copy under the same key. */
export const KIND_THINGS = {
  water: { for: ['energy', 'gut'] },
  sun: { for: ['energy', 'sleep', 'mood'], when: 'day' },
  shoulders: { for: ['calm', 'energy'] },
  friend: { for: ['mood'] },
  song: { for: ['mood', 'energy'] },
  list: { for: ['calm'] },
  no: { for: ['calm'] },
  warmDrink: { for: ['gut', 'calm', 'mood'] },
  hands: { for: ['calm', 'sleep'] },
  phoneAway: { for: ['calm', 'sleep'] },
  bedEarly: { for: ['sleep', 'energy'], when: 'evening' },
  shower: { for: ['sleep', 'calm', 'mood'], when: 'evening' },
  lieDown: { for: ['sleep', 'energy', 'gut'], when: 'day' },
  sitDown: { for: ['calm', 'gut'] },
  help: { for: ['calm', 'mood'] },
  tellThem: { for: ['mood'] },
  likeAFriend: { for: ['mood', 'calm'] },
  window: { for: ['calm', 'energy'] },
  corner: { for: ['calm'] },
  pretty: { for: ['mood'] },
  photo: { for: ['mood'] },
  lowLight: { for: ['sleep', 'calm'], when: 'evening' },
  softClothes: { for: ['gut', 'sleep', 'mood'], when: 'evening' },
  walk: { for: ['energy', 'mood', 'gut'], when: 'day' },
  carMinute: { for: ['calm'], when: 'day' },
  twoPages: { for: ['sleep', 'calm'], when: 'evening' },
  silly: { for: ['mood'] },
  doneList: { for: ['mood', 'calm'], when: 'evening' },
} as const satisfies Record<string, KindRule>;

export type KindKey = keyof typeof KIND_THINGS;
export const KIND_KEYS = Object.keys(KIND_THINGS) as KindKey[];

const isKind = (v: unknown): v is KindKey => (KIND_KEYS as readonly unknown[]).includes(v);

const LOW = 2;
/** Evening ideas start at 5pm (app-day minutes, so after midnight still counts). */
export const EVENING_FROM = 17 * 60;

/** The answers that were low today, for picking a kind thing. */
export function lowOf(day: FeelGoodDay | null): KindNeed[] {
  if (!day) return [];
  return (['sleep', 'energy', 'mood', 'calm', 'gut'] as const).filter((d) => day[d] <= LOW);
}

/** A day that asks for something softer: a low mood or a lot of stress. */
export function hardDay(day: FeelGoodDay | null): boolean {
  return day !== null && (day.mood <= LOW || day.calm <= LOW);
}

/**
 * Today's kind thing. The same all day until they ask for another idea (`turn`),
 * then the next one. Ideas that answer a low answer come first, and what they did
 * in the last week waits its turn.
 */
export function kindThing(input: { day: FeelGoodDay | null; minutes: number; dayNumber: number; turn: number; lately: readonly KindKey[] }): KindKey {
  const evening = input.minutes >= EVENING_FROM;
  const low = lowOf(input.day);
  const fits = KIND_KEYS.filter((k) => {
    const rule: KindRule = KIND_THINGS[k];
    return !rule.when || (rule.when === 'evening') === evening;
  });
  // Turning the list by the day keeps two days in a row from starting on the same idea.
  const from = ((input.dayNumber * 5) % fits.length + fits.length) % fits.length;
  const turned = [...fits.slice(from), ...fits.slice(0, from)];
  const rank = (k: KindKey) => (input.lately.includes(k) ? 2 : 0) + (low.length === 0 || (KIND_THINGS[k].for as readonly KindNeed[]).some((n) => low.includes(n)) ? 0 : 1);
  const order = [0, 1, 2, 3].flatMap((r) => turned.filter((k) => rank(k) === r));
  return order[input.turn % order.length];
}

// ---------- breathing with the flower

export const BREATHS = ['quick', 'settle', 'sleep'] as const;
export type BreathKind = (typeof BREATHS)[number];

/** Seconds in and out. The out breath is always the longer one, and there's no holding. */
export const BREATH_PACE = { usual: { in: 4, out: 6 }, short: { in: 3, out: 4 } } as const;
export type BreathPace = keyof typeof BREATH_PACE;

const BREATH_SECONDS: Record<BreathKind, number> = { quick: 30, settle: 120, sleep: 180 };
/** A moment to get comfortable first. */
export const BREATH_READY = 3;
/** This many breaths already count as a flower, however the rest goes. */
export const BREATHS_COUNT = 3;

/** How many breaths: about 30 seconds, 2 minutes or 3, whichever pace they breathe at. */
export function breathRounds(kind: BreathKind, pace: BreathPace): number {
  if (kind === 'quick') return BREATHS_COUNT;
  const { in: i, out } = BREATH_PACE[pace];
  return Math.round(BREATH_SECONDS[kind] / (i + out));
}

export interface BreathNow {
  phase: 'ready' | 'in' | 'out' | 'done';
  /** Seconds to show, counting up from 1. */
  count: number;
  /** The breath they're on, from 1. */
  round: number;
  rounds: number;
}

/** Where someone is after this many whole seconds. */
export function breathAt(seconds: number, kind: BreathKind, pace: BreathPace): BreathNow {
  const rounds = breathRounds(kind, pace);
  if (seconds < BREATH_READY) return { phase: 'ready', count: Math.max(0, seconds) + 1, round: 1, rounds };
  const { in: i, out } = BREATH_PACE[pace];
  const t = seconds - BREATH_READY;
  const round = Math.floor(t / (i + out)) + 1;
  if (round > rounds) return { phase: 'done', count: 0, round: rounds, rounds };
  const at = t % (i + out);
  return at < i ? { phase: 'in', count: at + 1, round, rounds } : { phase: 'out', count: at - i + 1, round, rounds };
}

// ---------- the days, the good things, the bouquet

/** Long enough for one warm sentence. */
export const NOTE_MAX = 140;
/** Good things are kept for a year. */
export const KIND_KEEP_DAYS = 365;

export interface KindDay {
  date: LocalDate;
  /** The kind thing they did. */
  kind: KindKey | null;
  /** They took a slow breath. */
  breath: boolean;
  /** One good thing, in their own words. */
  note: string | null;
}

export const cleanNote = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX).trim();
  return text || null;
};

const bare = (date: LocalDate): KindDay => ({ date, kind: null, breath: false, note: null });
const something = (d: KindDay) => d.kind !== null || d.breath || d.note !== null;

/** A day read back from storage, or null when it isn't one (or has nothing in it). */
export function cleanKindDay(raw: unknown): KindDay | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.date !== 'string' || !isValidLocalDate(r.date)) return null;
  const day: KindDay = { date: r.date, kind: isKind(r.kind) ? r.kind : null, breath: r.breath === true, note: cleanNote(r.note) };
  return something(day) ? day : null;
}

export function kindDay(days: readonly KindDay[], date: LocalDate): KindDay {
  return days.find((d) => d.date === date) ?? bare(date);
}

/** Adds to a day (or takes away). A day with nothing in it is dropped. Newest first. */
export function withKindDay(days: readonly KindDay[], date: LocalDate, change: Partial<Omit<KindDay, 'date'>>, today: LocalDate): KindDay[] {
  const next = { ...kindDay(days, date), ...change };
  const from = addDays(today, -KIND_KEEP_DAYS);
  return [next, ...days.filter((d) => d.date !== date)].filter((d) => something(d) && d.date >= from).sort((a, b) => b.date.localeCompare(a.date));
}

/** What they did in the last week, so it isn't suggested again right away. */
export function kindLately(days: readonly KindDay[], today: LocalDate): KindKey[] {
  const from = addDays(today, -7);
  return days.filter((d) => d.date >= from && d.date < today).flatMap((d) => (d.kind ? [d.kind] : []));
}

export type Bloom = 'peony' | 'daisy' | 'tulip';

/** A kind thing is a peony, a breath a daisy, and a good thing a tulip. One flower a day. */
export function bloomOf(day: KindDay): Bloom | null {
  if (day.kind) return 'peony';
  if (day.breath) return 'daisy';
  return day.note ? 'tulip' : null;
}

export interface Bouquet {
  /** The Monday it began. */
  week: LocalDate;
  /** Monday first; only the days that have a flower. */
  blooms: Bloom[];
}

export function bouquetOf(days: readonly KindDay[], week: LocalDate): Bouquet {
  const end = addDays(week, 6);
  const blooms = days
    .filter((d) => d.date >= week && d.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((d) => bloomOf(d) ?? []);
  return { week, blooms };
}

/** Earlier weeks that have flowers, newest first. Weeks without any are simply not there. */
export function pastBouquets(days: readonly KindDay[], today: LocalDate, count: number): Bouquet[] {
  const now = weekStart(today);
  const weeks = [...new Set(days.map((d) => weekStart(d.date)))].filter((w) => w < now).sort((a, b) => b.localeCompare(a));
  return weeks.slice(0, count).map((w) => bouquetOf(days, w));
}

/** Good things, newest first. */
export function goodThings(days: readonly KindDay[]): { date: LocalDate; note: string }[] {
  return days.flatMap((d) => (d.note ? [{ date: d.date, note: d.note }] : []));
}

/** On a hard day, something good they wrote earlier. The same one all day. */
export function goodThingBack(days: readonly KindDay[], day: FeelGoodDay | null, today: LocalDate): { date: LocalDate; note: string } | null {
  if (!hardDay(day)) return null;
  const earlier = goodThings(days).filter((d) => d.date < today);
  return earlier.length > 0 ? earlier[dayNumber(today) % earlier.length] : null;
}
