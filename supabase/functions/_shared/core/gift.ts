// Today's gift: one small thing to do each day, and a gift that opens when it's
// done. It takes the place of three quests, a week's challenge and a season's
// twelve stickers.
//
// The day's thing is picked from what's still possible right now, for this
// person: nothing that had to happen this morning, no workout while expecting or
// on a recovery day, and only the small ones on a hard day. "Something else"
// picks another. The daily check-in isn't here: it has a card of its own on Today.
// Nothing here asks anyone to eat less, a day without a gift is
// just a day, and a gift that's been earned waits until it's opened. Pure; the
// phone keeps the days on the phone.

import { addDays, dayNumber, isValidLocalDate, toAppDay } from './days.ts';
import { type CardKey, isCard } from './foodCards.ts';
import { type MealRecord, mealProtein } from './meals.ts';
import type { LocalDate } from './types.ts';

/** Every thing there is, turning through logging, food and moving so two days in a row are different. */
export const GIFT_THINGS = [
  'two_meals',
  'plant',
  'protein_30_meal',
  'water',
  'swap',
  'log_early',
  'idea',
  'three_meals',
  'dinner',
  'protein_half_by_2',
  'workout',
  'protein_target',
  /** Always possible: what's left when it's late and nothing else is. */
  'log_meal',
] as const;
export type GiftThing = (typeof GIFT_THINGS)[number];

export const EARLY_LOG_BEFORE_MINUTES = 11 * 60;
export const HALF_PROTEIN_BY_MINUTES = 14 * 60;
export const BIG_PROTEIN_MEAL_G = 30;
export const GIFT_GLASSES = 4;

const HOUR = 60;
interface Rule {
  /** It isn't offered from this time on (app-day minutes): too little of the day is ahead. */
  until: number;
  /** It can't be done from this time on, so another takes its place. */
  gone?: number;
  /** Small enough for a hard day, and for someone's very first gift. */
  small?: true;
}

const RULES: Record<GiftThing, Rule> = {
  two_meals: { until: 17 * HOUR, small: true },
  plant: { until: 20 * HOUR, small: true },
  protein_30_meal: { until: 19 * HOUR },
  water: { until: 19 * HOUR, small: true },
  swap: { until: 21 * HOUR },
  log_early: { until: 10 * HOUR, gone: EARLY_LOG_BEFORE_MINUTES, small: true },
  idea: { until: 18 * HOUR },
  three_meals: { until: 13 * HOUR },
  dinner: { until: 18 * HOUR, gone: 22 * HOUR, small: true },
  protein_half_by_2: { until: 11 * HOUR, gone: HALF_PROTEIN_BY_MINUTES },
  workout: { until: 19 * HOUR },
  protein_target: { until: 15 * HOUR },
  log_meal: { until: 26 * HOUR, small: true },
};

/** What the day and the person look like right now. */
export interface GiftDay {
  date: LocalDate;
  /** App-day minutes (the day starts at 2am). */
  minutes: number;
  /** Today's meals. */
  meals: readonly MealRecord[];
  /** How many workouts today. */
  workouts: number;
  proteinTargetG: number;
  timeZone: string;
  /** Plants eaten today that the week hadn't had yet. */
  newPlants: number;
  glasses: number;
  /** Whether tonight's dinner is decided, or null for someone who doesn't have it. */
  dinnerSet: boolean | null;
  /** No workouts: expecting, or a recovery day. */
  easyBody: boolean;
  /** A small appetite (the GLP-1 companion is on): no big meals and no third one. */
  smallAppetite: boolean;
  /** A low mood or a lot of stress: only the small things. */
  hardDay: boolean;
}

export interface GiftStep {
  thing: GiftThing;
  /** What's done so far, and what it takes, in the thing's own unit. */
  current: number;
  need: number;
  progress: number;
  done: boolean;
}

export function giftStep(thing: GiftThing, day: GiftDay): GiftStep {
  const minutesOf = (m: MealRecord) => toAppDay(m.loggedAt, day.timeZone).minutes;
  const protein = (meals: readonly MealRecord[]) => Math.round(meals.reduce((sum, m) => sum + mealProtein(m), 0));
  const target = Math.max(1, Math.round(day.proteinTargetG));
  const measure = (): [number, number] => {
    switch (thing) {
      case 'log_meal':
        return [day.meals.length, 1];
      case 'two_meals':
        return [day.meals.length, 2];
      case 'three_meals':
        return [day.meals.length, 3];
      case 'log_early':
        return [day.meals.some((m) => minutesOf(m) < EARLY_LOG_BEFORE_MINUTES) ? 1 : 0, 1];
      case 'protein_target':
        return [protein(day.meals), target];
      case 'protein_half_by_2':
        return [protein(day.meals.filter((m) => minutesOf(m) < HALF_PROTEIN_BY_MINUTES)), Math.ceil(target / 2)];
      case 'protein_30_meal':
        return [Math.round(Math.max(0, ...day.meals.map((m) => mealProtein(m)))), BIG_PROTEIN_MEAL_G];
      case 'swap':
        return [day.meals.filter((m) => m.countsAsSwap).length, 1];
      case 'workout':
        return [day.workouts, 1];
      case 'idea':
        return [day.meals.filter((m) => m.source === 'idea').length, 1];
      case 'plant':
        return [day.newPlants, 1];
      case 'water':
        return [day.glasses, GIFT_GLASSES];
      case 'dinner':
        return [day.dinnerSet ? 1 : 0, 1];
    }
  };
  const [current, need] = measure();
  return { thing, current, need, progress: Math.min(1, current / need), done: current >= need };
}

/** Whether a thing suits this person today (whatever the time). */
function suits(thing: GiftThing, day: GiftDay): boolean {
  if (day.hardDay && !RULES[thing].small) return false;
  switch (thing) {
    case 'workout':
      return !day.easyBody;
    case 'dinner':
      return day.dinnerSet !== null;
    case 'three_meals':
    case 'protein_30_meal':
      return !day.smallAppetite;
    default:
      return true;
  }
}

/** What can be asked right now: it suits them, there's time for it, and it isn't done yet. */
export function giftPool(day: GiftDay, options: { first?: boolean } = {}): GiftThing[] {
  const pool = GIFT_THINGS.filter((t) => t !== 'log_meal' && suits(t, day) && day.minutes < RULES[t].until && (!options.first || RULES[t].small) && !giftStep(t, day).done);
  return pool.length > 0 ? pool : ['log_meal'];
}

/** A number that jumps around from day to day, so the picks don't follow a pattern. */
const shuffled = (date: LocalDate) => Math.imul(dayNumber(date), 0x9e3779b1) >>> 16;

/** The day's thing when nothing is picked yet. `lately`: what the last days asked, newest first, so it isn't the same again (or, with little to pick from, the one from longest ago). */
export function pickThing(day: GiftDay, options: { first?: boolean; lately?: readonly GiftThing[] } = {}): GiftThing {
  const pool = giftPool(day, options);
  const lately = options.lately ?? [];
  const fresh = pool.filter((t) => !lately.includes(t));
  if (fresh.length > 0) return fresh[shuffled(day.date) % fresh.length];
  return pool.reduce((oldest, t) => (lately.indexOf(t) > lately.indexOf(oldest) ? t : oldest));
}

/** "Something else": the next thing after this one, round and round. */
export function nextThing(now: GiftThing, day: GiftDay, options: { first?: boolean } = {}): GiftThing {
  const pool = giftPool(day, options).filter((t) => t !== now);
  if (pool.length === 0) return now;
  const at = GIFT_THINGS.indexOf(now);
  return pool.find((t) => GIFT_THINGS.indexOf(t) > at) ?? pool[0];
}

/** Whether the picked thing still makes sense: it can still be done, and it still suits the day. */
export function stillStands(thing: GiftThing, day: GiftDay): boolean {
  if (giftStep(thing, day).done) return true;
  return suits(thing, day) && day.minutes < (RULES[thing].gone ?? Infinity);
}

// ---------- what the phone keeps

export interface GiftPick {
  date: LocalDate;
  thing: GiftThing;
}

export interface OpenedGift extends GiftPick {
  card: CardKey;
}

export interface GiftRecord {
  /** Today's thing. */
  today: GiftPick | null;
  /** Earned and not opened yet, oldest first. */
  waiting: GiftPick[];
  /** Opened, newest first. */
  opened: OpenedGift[];
}

export const EMPTY_GIFTS: GiftRecord = { today: null, waiting: [], opened: [] };

/** Earned gifts keep this many days' worth. */
export const GIFTS_WAITING_MAX = 7;

const isThing = (v: unknown): v is GiftThing => (GIFT_THINGS as readonly unknown[]).includes(v);

function cleanPick(raw: unknown): GiftPick | null {
  if (!raw || typeof raw !== 'object') return null;
  const { date, thing } = raw as Record<string, unknown>;
  return typeof date === 'string' && isValidLocalDate(date) && isThing(thing) ? { date, thing } : null;
}

/** The record read back from the phone, whatever's in it. One gift a day, and a day is either waiting or opened. */
export function cleanGifts(raw: unknown): GiftRecord {
  if (!raw || typeof raw !== 'object') return EMPTY_GIFTS;
  const r = raw as Record<string, unknown>;
  const days = new Set<LocalDate>();
  const once = <T extends GiftPick>(list: T[]) => list.filter((g) => !days.has(g.date) && days.add(g.date));
  const opened = once(
    (Array.isArray(r.opened) ? r.opened : [])
      .map((o): OpenedGift | null => {
        const pick = cleanPick(o);
        const card = (o as Record<string, unknown> | null)?.card;
        return pick && isCard(card) ? { ...pick, card } : null;
      })
      .filter((o): o is OpenedGift => o !== null)
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  const waiting = once(
    (Array.isArray(r.waiting) ? r.waiting : [])
      .map(cleanPick)
      .filter((g): g is GiftPick => g !== null)
      .sort((a, b) => a.date.localeCompare(b.date)),
  ).slice(-GIFTS_WAITING_MAX);
  return { today: cleanPick(r.today), waiting, opened };
}

export const openedOn = (record: GiftRecord, date: LocalDate): OpenedGift | null => record.opened.find((g) => g.date === date) ?? null;
const earnedOn = (record: GiftRecord, date: LocalDate) => record.waiting.some((g) => g.date === date) || openedOn(record, date) !== null;

const LATELY_DAYS = 6;

/**
 * The record as it should be right now: today's thing picked (or picked again
 * when it can't be done any more), and put with the waiting gifts once it's done.
 * The same record comes back when nothing changes.
 */
export function settle(record: GiftRecord, day: GiftDay): GiftRecord {
  if (earnedOn(record, day.date)) return record;
  const kept = record.today?.date === day.date && stillStands(record.today.thing, day) ? record.today : null;
  const lately = [...record.opened, ...record.waiting]
    .filter((g) => g.date < day.date && g.date >= addDays(day.date, -LATELY_DAYS))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((g) => g.thing);
  const today = kept ?? { date: day.date, thing: pickThing(day, { first: isFirst(record), lately }) };
  if (giftStep(today.thing, day).done) return { ...record, today, waiting: [...record.waiting, today].slice(-GIFTS_WAITING_MAX) };
  return kept ? record : { ...record, today };
}

/** Nobody's first gift should be a hard one. */
export const isFirst = (record: GiftRecord): boolean => record.opened.length === 0 && record.waiting.length === 0;

/** Asks for something else today. */
export function swapThing(record: GiftRecord, day: GiftDay): GiftRecord {
  if (record.today?.date !== day.date || earnedOn(record, day.date)) return record;
  return { ...record, today: { date: day.date, thing: nextThing(record.today.thing, day, { first: isFirst(record) }) } };
}

/** Whether there's something else to ask for. */
export const canSwap = (record: GiftRecord, day: GiftDay): boolean => swapThing(record, day).today?.thing !== record.today?.thing;

/** Opens the oldest waiting gift, with the card that was in it. */
export function openGift(record: GiftRecord, card: CardKey): GiftRecord {
  const [gift, ...waiting] = record.waiting;
  if (!gift) return record;
  return { ...record, waiting, opened: [{ ...gift, card }, ...record.opened].sort((a, b) => b.date.localeCompare(a.date)) };
}

export type GiftView =
  /** Earned: `more` others are waiting behind it. */
  | { state: 'ready'; gift: GiftPick; more: number }
  | { state: 'todo'; step: GiftStep }
  | { state: 'opened'; gift: OpenedGift };

/** What the card shows, from a settled record. */
export function giftView(record: GiftRecord, day: GiftDay): GiftView | null {
  if (record.waiting.length > 0) return { state: 'ready', gift: record.waiting[0], more: record.waiting.length - 1 };
  const opened = openedOn(record, day.date);
  if (opened) return { state: 'opened', gift: opened };
  return record.today?.date === day.date ? { state: 'todo', step: giftStep(record.today.thing, day) } : null;
}
