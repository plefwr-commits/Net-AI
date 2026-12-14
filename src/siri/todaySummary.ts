// Stage 52: today in one small package for Siri and the Apple Watch. The phone
// builds it from what it already has (the same day the widget shows), with
// every line already written, and hands it to the native side. Siri reads its
// answers from it without opening the app, and the watch draws from it. After
// 2am (`until`) the day has turned over, so they say the fresh lines instead.
// Numbers off: the ring fills with meals, and nothing says grams.

import { addDays, appDayRange, dayNumber, toAppDay } from '@core/days.ts';
import { mealPlants } from '@core/plants.ts';
import { computeStreak } from '@core/streak.ts';
import type { LocalDate } from '@core/types.ts';
import type { Usual } from '@core/usuals.ts';

import { copy } from '@/copy/en-US.ts';
import type { WidgetDay } from '@/widget/widgetFaces.ts';

/** Bumped when the shape changes, so an older watch app can tell. */
export const SUMMARY_VERSION = 1;
/** Usuals Siri can pick from by name (the watch lists the same ones). */
export const SIRI_USUALS = 8;
/** How many handled requests the summary lists, so the watch drops its own copies. */
export const APPLIED_KEEP = 30;
/** With numbers off the ring is full at three meals, like the day sheet. */
const CALM_FULL_MEALS = 3;

export interface SummaryUsual {
  /** The usual's key ("name|portion"): what Siri and the watch send back. */
  id: string;
  title: string;
  subtitle: string;
  /** For the watch's own quick fill before the phone answers (0 with numbers off). */
  proteinG: number;
}

export interface TodaySummary {
  v: number;
  date: LocalDate;
  /** Epoch ms of the next 2am. */
  until: number;
  numbersOff: boolean;
  ring: { fill: number; big: string; of: string; hit: boolean };
  /** 0 with numbers off, so nothing on the other side can show them. */
  proteinG: number;
  targetG: number;
  meals: number;
  plants: number;
  streak: number;
  lit: boolean;
  streakWords: string;
  water: {
    glasses: number;
    target: number;
    words: string;
    /** The words at 0, 1, 2... glasses, so Siri can count one more before the app runs. */
    steps: string[];
  };
  /** The line under the ring. */
  line: string;
  next: { name: string; proteinG: number } | null;
  say: {
    today: string;
    next: string;
    fresh: string;
    freshNext: string;
    /** What Siri says after glass n (index n - 1), so it can count without the app. */
    water: string[];
  };
  usuals: SummaryUsual[];
  /** Requests from Siri and the watch already in today's numbers. */
  applied: string[];
  words: {
    title: string;
    usualsTitle: string;
    waterTitle: string;
    addGlass: string;
    sent: string;
    waiting: string;
    logged: string;
    noUsuals: string;
    freshBig: string;
    freshOf: string;
    freshLine: string;
    freshStreak: string;
    /** The watch counts its own taps in before the phone answers. */
    hit: string;
    mealWord: string;
    mealsWord: string;
  };
}

export interface SummaryInput {
  day: WidgetDay;
  numbersOff: boolean;
  /** Today's meals (app day), for the meal and plant counts. */
  mealsToday: readonly { foodName: string; plants?: readonly string[] | null }[];
  water: { glasses: number; target: number };
  usuals: readonly Usual[];
  applied: readonly string[];
}

const MAX_WATER_LINES = 16;

function usualSubtitle(usual: Usual, numbersOff: boolean): string {
  const g = Math.round(usual.proteinGPerServing * usual.servings);
  return numbersOff || g <= 0 ? usual.portion : `${usual.portion}, ${copy.siri.watch.usualProtein(g)}`;
}

export function toSummaryUsual(usual: Usual, numbersOff: boolean): SummaryUsual {
  return {
    id: usual.key,
    title: usual.foodName,
    subtitle: usualSubtitle(usual, numbersOff),
    proteinG: numbersOff ? 0 : Math.round(usual.proteinGPerServing * usual.servings),
  };
}

function waterLines(target: number): string[] {
  const s = copy.siri.say;
  return Array.from({ length: MAX_WATER_LINES }, (_, i) => {
    const glass = i + 1;
    if (glass < target) return s.water(glass, target);
    if (glass === target) return s.waterDone(target);
    return s.waterExtra(glass);
  });
}

export function todaySummary(input: SummaryInput): TodaySummary {
  const { day, numbersOff } = input;
  const s = copy.siri.say;
  const w = copy.siri.watch;
  const at = toAppDay(day.nowMs, day.timeZone);
  const today = at.date;
  const proteinG = Math.max(Math.round(day.proteinG), 0);
  const targetG = Math.max(Math.round(day.targetG), 0);
  const hit = targetG > 0 && proteinG >= targetG;
  const meals = input.mealsToday.length;
  const plants = new Set(input.mealsToday.flatMap((m) => mealPlants({ foodName: m.foodName, plants: m.plants ?? null }))).size;
  const streak = computeStreak(day.loggedDates, today);
  const tomorrow = computeStreak(day.loggedDates, addDays(today, 1));
  // With numbers off a hit target isn't news, so the next stop stays.
  const next = hit && !numbersOff ? null : day.nextAt(at.minutes);

  const ring = numbersOff
    ? { fill: Math.min(1, meals / CALM_FULL_MEALS), big: w.mealsBig(meals), of: w.mealsOf(meals), hit: false }
    : { fill: targetG > 0 ? Math.min(proteinG / targetG, 1) : 0, big: w.gramsBig(proteinG), of: w.of(targetG), hit };

  const line = numbersOff
    ? next
      ? s.nextCalm(next.name)
      : copy.calm.calmLine(meals)
    : hit
      ? copy.widget.hitLines[dayNumber(today) % copy.widget.hitLines.length]
      : next
        ? copy.widget.next(next.name, next.proteinG)
        : proteinG === 0
          ? copy.widget.start
          : copy.widget.toGo(targetG - proteinG);

  const streakSay = streak.current <= 0 ? '' : streak.loggedToday ? s.streakLit(streak.current) : s.streakWaiting(streak.current);
  const todaySay = numbersOff
    ? (meals === 0 ? s.calmNone : s.calm(meals, plants)) + streakSay
    : (proteinG === 0 ? s.proteinNone : hit ? s.proteinHit(proteinG) : s.protein(proteinG, targetG)) + streakSay;
  const nextSay = hit && !numbersOff ? s.nextHit : next ? (numbersOff ? s.nextCalm(next.name) : s.next(next.name, next.proteinG)) : s.nextNone;

  return {
    v: SUMMARY_VERSION,
    date: today,
    until: appDayRange(today, day.timeZone).end.getTime(),
    numbersOff,
    ring,
    proteinG: numbersOff ? 0 : proteinG,
    targetG: numbersOff ? 0 : targetG,
    meals,
    plants,
    streak: streak.current,
    lit: streak.loggedToday,
    streakWords: streak.current > 0 ? w.streakDays(streak.current) : w.noStreak,
    water: {
      glasses: input.water.glasses,
      target: input.water.target,
      words: w.water(input.water.glasses, input.water.target),
      steps: Array.from({ length: MAX_WATER_LINES + 1 }, (_, n) => w.water(n, input.water.target)),
    },
    line,
    next: next ? { name: next.name, proteinG: numbersOff ? 0 : next.proteinG } : null,
    say: {
      today: todaySay,
      next: nextSay,
      fresh: numbersOff ? s.freshCalm : s.fresh,
      freshNext: s.nextNone,
      water: waterLines(input.water.target),
    },
    usuals: input.usuals.slice(0, SIRI_USUALS).map((u) => toSummaryUsual(u, numbersOff)),
    applied: input.applied.slice(-APPLIED_KEEP),
    words: {
      title: w.title,
      usualsTitle: w.usualsTitle,
      waterTitle: w.waterTitle,
      addGlass: w.addGlass,
      sent: w.sent,
      waiting: w.waiting,
      logged: w.logged,
      noUsuals: w.noUsuals,
      freshBig: numbersOff ? w.mealsBig(0) : w.gramsBig(0),
      freshOf: numbersOff ? w.mealsOf(0) : w.of(targetG),
      freshLine: numbersOff ? copy.calm.calmLine(0) : copy.widget.fresh,
      freshStreak: tomorrow.current > 0 ? w.streakDays(tomorrow.current) : w.noStreak,
      // Numbers off has no target to hit, so the watch never gets the words.
      hit: numbersOff ? '' : copy.widget.hit,
      mealWord: w.mealsOf(1),
      mealsWord: w.mealsOf(2),
    },
  };
}
