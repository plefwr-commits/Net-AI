// What Progress opens with: one sentence about the last seven days, the days it
// is true for, and one next step. Pure: it's worked out on the phone from what's
// already there, and never sent or counted.
//
// Promises the tests hold:
// - The sentence is always something that happened, never something that didn't.
//   A week that went down is never compared, and a quiet week is just quiet.
// - Eating less is never good news. While the days have run light, moving isn't
//   praised or asked for either: the step is something good to eat.
// - A heavy week is said kindly, and its step is about her, not about numbers.
// - With numbers off, protein stays out of it.
// - Today isn't over. Until something is done today, its seven days are the seven
//   that ended yesterday, so nobody wakes up to "6 of the last 7 days".

import { AWAY_DAYS } from './comeback.ts';
import { addDays, daysBetween } from './days.ts';
import { FEEL_GOOD_DIMS, type DishTag, type FeelGoodDay, type FeelGoodDim, type FeelLevel, roughPatch } from './feelGood.ts';
import { type ScorePart, SCORE_PARTS } from './health.ts';
import type { KindDay } from './kindness.ts';
import type { DayTotals, LocalDate } from './types.ts';
import { clearRise, NEED_DAYS } from './weekTest.ts';
import type { WellNext } from './wellScore.ts';

export const STORY_DAYS = 7;

/** Things done on a day, in the order the numbers are shown. */
export const DEEDS = ['logged', 'protein', 'moved', 'kind'] as const;
export type Deed = (typeof DEEDS)[number];

export interface StoryInput {
  today: LocalDate;
  /** The app day the account was made. */
  since: LocalDate;
  days: readonly DayTotals[];
  proteinTargetG: number;
  /** Days with a workout or a walk. */
  movedOn: ReadonlySet<LocalDate>;
  /** The feel-good check-ins, or null with the check-in off. */
  feels: readonly FeelGoodDay[] | null;
  /** Kind things, slow breaths and good things written down, or null with the check-in off. */
  kind: readonly KindDay[] | null;
  numbersOff: boolean;
  /** The last few full days ran light (the safety net's signal). */
  light: boolean;
}

/** Oldest first, ending on the story's `until`: the days the sentence is about. */
export type DayMarks = readonly boolean[];
export type DayLevels = readonly (FeelLevel | null)[];

export type WeekStory =
  /** A low mood or a lot of stress on most days, and the days she looked after herself anyway. */
  | { key: 'heavy'; until: LocalDate; on: DayMarks; n: number }
  /** A feeling that clearly went up from the seven days before. */
  | { key: 'better'; until: LocalDate; dim: FeelGoodDim; levels: DayLevels; now: number; before: number }
  /** A feeling that was good on most days. */
  | { key: 'good'; until: LocalDate; dim: FeelGoodDim; levels: DayLevels; n: number }
  /** Something done on most days, and how many more than in the seven before (0 unless it's more). */
  | { key: Deed; until: LocalDate; on: DayMarks; n: number; more: number }
  /** New here, and every day since has a meal. */
  | { key: 'every'; until: LocalDate; on: DayMarks; n: number }
  | { key: 'first'; until: LocalDate; on: DayMarks }
  /** A break, and then a meal in the last few days. */
  | { key: 'back'; until: LocalDate; on: DayMarks }
  | { key: 'quiet' };

/** When two things are as true of the week, the one that's more worth hearing goes first. */
const WORTH_HEARING: readonly Deed[] = ['kind', 'protein', 'moved', 'logged'];
/** How many days out of seven make a big week of each thing. */
const PLENTY: Record<Deed, number> = { logged: STORY_DAYS, protein: 5, moved: 4, kind: 3 };
/** Out of 1: a thing has to be this true of the week before it can be the sentence. */
const ENOUGH = 0.6;
/** More than the week before is news, so each extra day helps a thing be the one that's said. */
const NEWS = 0.15;
/** Good or Great. */
const GOOD = 4;
const GOOD_DAYS = 5;
/** Coming back stays the sentence this many days. */
const BACK_DAYS = 3;

const week = (until: LocalDate, back = 0): LocalDate[] => Array.from({ length: STORY_DAYS }, (_, i) => addDays(until, i - (STORY_DAYS - 1) - back));
/** The last of a thing's seven days: today once it's done, and yesterday until then. */
const untilFor = (today: LocalDate, doneToday: boolean): LocalDate => (doneToday ? today : addDays(today, -1));
const count = (on: DayMarks) => on.filter(Boolean).length;
const tenths = (n: number) => Math.round(n * 10) / 10;

/** Which days each thing was done on. */
function doneOn(input: StoryInput): Record<Deed, ReadonlySet<LocalDate>> {
  const eaten = input.days.filter((d) => d.mealCount > 0);
  return {
    logged: new Set(eaten.map((d) => d.date)),
    protein: new Set(eaten.filter((d) => input.proteinTargetG > 0 && d.proteinG >= input.proteinTargetG).map((d) => d.date)),
    moved: input.movedOn,
    kind: new Set((input.kind ?? []).filter((d) => d.kind !== null || d.breath || d.note !== null).map((d) => d.date)),
  };
}

/** Whether a deed can be good news now. */
const canPraise = (deed: Deed, input: StoryInput) => (deed === 'protein' ? !input.numbersOff : deed === 'moved' ? !input.light : true);

/** The meal that ended a break, if it was in the last few days. */
function cameBack(logged: ReadonlySet<LocalDate>, today: LocalDate): boolean {
  const recent = Array.from({ length: BACK_DAYS }, (_, i) => addDays(today, -i)).filter((d) => logged.has(d));
  const first = recent[recent.length - 1];
  if (!first) return false;
  const last = [...logged].filter((d) => d < first).sort().pop();
  return last !== undefined && daysBetween(last, first) > AWAY_DAYS;
}

function feelingOf(feels: readonly FeelGoodDay[], today: LocalDate): Extract<WeekStory, { key: 'better' | 'good' }> | null {
  const byDate = new Map(feels.map((d) => [d.date, d]));
  const levels = (dates: readonly LocalDate[], dim: FeelGoodDim) => dates.flatMap((d) => byDate.get(d)?.[dim] ?? []);
  const until = untilFor(today, byDate.has(today));
  const [now, before] = [week(until), week(until, STORY_DAYS)];
  const shown = (dim: FeelGoodDim): DayLevels => now.map((d) => byDate.get(d)?.[dim] ?? null);
  const mean = (xs: readonly number[]) => xs.reduce((n, x) => n + x, 0) / xs.length;

  const risen = FEEL_GOOD_DIMS.flatMap((dim) => {
    const [a, b] = [levels(before, dim), levels(now, dim)];
    if (a.length < NEED_DAYS || b.length < NEED_DAYS || !clearRise(a, b)) return [];
    // "Better" has to feel true too: a week that's still low isn't called one.
    return mean(b) >= 3 ? [{ dim, before: tenths(mean(a)), now: tenths(mean(b)), by: mean(b) - mean(a) }] : [];
  }).sort((x, y) => y.by - x.by)[0];
  if (risen) return { key: 'better', until, dim: risen.dim, levels: shown(risen.dim), now: risen.now, before: risen.before };

  const good = FEEL_GOOD_DIMS.map((dim) => ({ dim, n: levels(now, dim).filter((l) => l >= GOOD).length }))
    .filter((d) => d.n >= GOOD_DAYS)
    .sort((x, y) => y.n - x.n)[0];
  return good ? { key: 'good', until, dim: good.dim, levels: shown(good.dim), n: good.n } : null;
}

/** The one sentence. */
export function weekStory(input: StoryInput): WeekStory {
  const { today, since, feels } = input;
  const done = doneOn(input);
  const now = week(today);
  const logged: DayMarks = now.map((d) => done.logged.has(d));
  const isNew = daysBetween(since, today) < STORY_DAYS;

  if (feels && roughPatch(feels, today)) {
    const caredOn = (d: LocalDate) => DEEDS.some((deed) => deed !== 'protein' && canPraise(deed, input) && done[deed].has(d));
    const until = untilFor(today, caredOn(today));
    const cared = week(until).map(caredOn);
    return { key: 'heavy', until, on: cared, n: count(cared) };
  }
  if (isNew) {
    const days = now.filter((d) => d >= since);
    // Today isn't over, so it only counts once it has a meal.
    const every = days.every((d) => d === today || done.logged.has(d));
    if (count(logged) < 2) return { key: 'first', until: today, on: now.map((d) => DEEDS.some((deed) => done[deed].has(d))) };
    if (every) return { key: 'every', until: today, on: logged, n: count(logged) };
  } else if (cameBack(done.logged, today)) return { key: 'back', until: today, on: logged };

  const feeling = feels ? feelingOf(feels, today) : null;
  if (feeling?.key === 'better') return feeling;

  const deeds = DEEDS.filter((deed) => canPraise(deed, input)).map((deed) => {
    const until = untilFor(today, done[deed].has(today));
    const on = week(until).map((d) => done[deed].has(d));
    const n = count(on);
    const before = week(until, STORY_DAYS);
    // There's only a week to be more than when they were here for all of it, and it had something in it.
    const fair = since <= before[0] && before.some((d) => done.logged.has(d));
    const more = fair ? Math.max(0, n - before.filter((d) => done[deed].has(d)).length) : 0;
    return { key: deed, until, on, n, more, enough: n / PLENTY[deed], worth: Math.min(1, n / PLENTY[deed]) + NEWS * more };
  });
  const best = deeds.filter((d) => d.enough >= ENOUGH).sort((a, b) => b.worth - a.worth || WORTH_HEARING.indexOf(a.key) - WORTH_HEARING.indexOf(b.key))[0];
  // A feeling that held all week is worth more than a habit, unless the habit is news.
  if (feeling && !(best && best.more >= 2)) return feeling;
  const pick = best ?? deeds.filter((d) => d.n > 0).sort((a, b) => b.enough - a.enough)[0];
  return pick ? { key: pick.key, until: pick.until, on: pick.on, n: pick.n, more: pick.more } : { key: 'quiet' };
}

/** The other things the week had, without the one the sentence says and without zeros. */
export function alsoThisWeek(input: StoryInput & { flips: number }, story: WeekStory, most = 3): { key: Deed | 'flips'; n: number }[] {
  const done = doneOn(input);
  const daysOf = (deed: Deed) => count(week(untilFor(input.today, done[deed].has(input.today))).map((d) => done[deed].has(d)));
  const said: readonly string[] = story.key === 'every' || story.key === 'first' || story.key === 'back' ? ['logged'] : [story.key];
  return [...DEEDS.filter((deed) => canPraise(deed, input)).map((key) => ({ key, n: daysOf(key) })), { key: 'flips' as const, n: input.flips }]
    .filter(({ key, n }) => n > 0 && !said.includes(key))
    .slice(0, most);
}

// ---------- the next step

export type StepKey = 'log' | 'protein' | 'spread' | 'moving' | 'rest';

export type WeekStep =
  /** Her 7-day test has an answer. */
  | { key: 'seeTest' }
  /** The days ran light: something good to eat, and nothing else. */
  | { key: 'eat' }
  | { key: 'why' }
  /** Her test is going, and today isn't ticked. */
  | { key: 'tick' }
  /** A feeling that was low all week: one small change to try. */
  | { key: 'change'; dim: FeelGoodDim }
  | { key: 'nutrients'; nutrient: DishTag }
  | { key: StepKey }
  /** Today has nothing more to ask. */
  | { key: 'story' };

export interface StepInput {
  story: WeekStory['key'];
  light: boolean;
  numbersOff: boolean;
  /** Her 7-day test: its answer is ready, today still has its tick to give, or it's under way. */
  test: 'ready' | 'tick' | 'going' | null;
  /** The feeling that was low all week, when one was. */
  low: FeelGoodDim | null;
  /** What the Health score would do next, so the two pages never disagree. */
  next: { kind: 'well'; next: WellNext | null } | { kind: 'plain'; parts: Record<ScorePart, number>; order: readonly ScorePart[]; done: Record<ScorePart, boolean> };
}

/** Out of 5: an average this low, on most days, is the hard part of a week. */
const LOW_WEEK = 2.6;

/** The feeling that was lowest over the week, if it really was low. */
export function lowFeeling(feels: readonly FeelGoodDay[], today: LocalDate): FeelGoodDim | null {
  const from = addDays(today, -(STORY_DAYS - 1));
  const recent = feels.filter((d) => d.date >= from && d.date <= today);
  if (recent.length < NEED_DAYS) return null;
  const averages = FEEL_GOOD_DIMS.map((dim) => ({ dim, average: recent.reduce((n, d) => n + d[dim], 0) / recent.length }));
  const lowest = averages.sort((a, b) => a.average - b.average)[0];
  return lowest.average <= LOW_WEEK ? lowest.dim : null;
}

export function weekStep(input: StepInput): WeekStep {
  const { story, next } = input;
  if (input.light) return { key: 'eat' };
  if (story === 'heavy') return { key: 'why' };
  if (input.test === 'ready') return { key: 'seeTest' };
  if (input.test === 'tick') return { key: 'tick' };
  if (story === 'quiet') return { key: 'log' };
  if (input.low !== null && input.test === null) return { key: 'change', dim: input.low };
  const plain = (part: ScorePart | 'rest'): WeekStep => ({ key: part === 'showingUp' ? 'log' : part === 'spread' && input.numbersOff ? 'protein' : part });
  if (next.kind === 'well') {
    if (next.next === null) return { key: 'story' };
    return next.next.part === 'nutrients' ? { key: 'nutrients', nutrient: next.next.nutrient } : plain(next.next.part);
  }
  const open = SCORE_PARTS.filter((p) => next.parts[p] < 1 && !next.done[p]).sort((a, b) => next.parts[a] - next.parts[b] || next.order.indexOf(a) - next.order.indexOf(b))[0];
  return open === undefined ? { key: 'story' } : plain(open);
}
