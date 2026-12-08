// Stage 37: what the widget shows through the rest of the day. The phone
// redraws a widget on its own schedule, so the app sends every face up front:
// now, one at each meal window still to come (the next stop moves on), and a
// fresh one at 2am when the app day turns over. Never calories, never weight.

import { pathSlotStart, type PathSlot } from '@core/coachMoves.ts';
import { addDays, appDayRange, dayNumber, localTimeToInstant, toAppDay } from '@core/days.ts';
import { computeStreak } from '@core/streak.ts';
import type { LocalDate } from '@core/types.ts';

import { copy } from '@/copy/en-US.ts';

import type { WidgetFace } from './widgetShape.ts';

export interface WidgetDay {
  nowMs: number;
  timeZone: string;
  proteinG: number;
  targetG: number;
  /** Every day with a meal, for the streak now and after 2am. */
  loggedDates: readonly LocalDate[];
  /** The coach's next stop at an app-day minute (the same dish Plan my day shows), or null. */
  nextAt: (appMinutes: number) => { name: string; proteinG: number } | null;
}

/** Meal windows that open later in the day, each a new next stop. */
const LATER: readonly PathSlot[] = ['lunch', 'snack', 'dinner', 'late'];

const SAME_DAY_END = 24 * 60;

function streakParts(dates: readonly LocalDate[], date: LocalDate) {
  const streak = computeStreak(dates, date);
  return {
    streak: String(streak.current),
    streakWords: streak.current > 0 ? copy.widget.streakDays(streak.current) : copy.widget.noStreak,
    lit: streak.loggedToday,
  };
}

function sameFace(a: WidgetFace, b: WidgetFace): boolean {
  return a.line === b.line && a.big === b.big && a.streak === b.streak && a.lit === b.lit && a.hit === b.hit;
}

export function widgetFaces(day: WidgetDay): WidgetFace[] {
  const w = copy.widget;
  const at = toAppDay(day.nowMs, day.timeZone);
  const today = at.date;
  const proteinG = Math.max(Math.round(day.proteinG), 0);
  const targetG = Math.max(Math.round(day.targetG), 0);
  const hit = targetG > 0 && proteinG >= targetG;
  const ring = {
    fill: targetG > 0 ? Math.min(proteinG / targetG, 1) : 0,
    big: w.grams(proteinG),
    of: w.of(targetG),
    percent: w.percent(targetG > 0 ? (proteinG / targetG) * 100 : 0),
    inline: hit ? w.inlineHit(proteinG) : w.inline(proteinG, targetG),
    hit,
    ...streakParts(day.loggedDates, today),
  };
  const lineAt = (minutes: number): string => {
    if (hit) return w.hitLines[dayNumber(today) % w.hitLines.length];
    const next = day.nextAt(minutes);
    if (next) return w.next(next.name, next.proteinG);
    return proteinG === 0 ? w.start : w.toGo(targetG - proteinG);
  };

  const faces: WidgetFace[] = [{ from: 0, ...ring, line: lineAt(at.minutes) }];
  for (const slot of LATER) {
    const minutes = pathSlotStart(slot);
    if (minutes <= at.minutes || minutes >= SAME_DAY_END) continue;
    const face: WidgetFace = { from: localTimeToInstant(today, minutes, day.timeZone).getTime(), ...ring, line: lineAt(minutes) };
    if (!sameFace(face, faces[faces.length - 1])) faces.push(face);
  }

  // 2am: a new app day, an empty ring, and the streak as it stands then.
  faces.push({
    from: appDayRange(today, day.timeZone).end.getTime(),
    fill: 0,
    big: w.grams(0),
    of: w.of(targetG),
    percent: w.percent(0),
    line: w.fresh,
    inline: w.inline(0, targetG),
    hit: false,
    ...streakParts(day.loggedDates, addDays(today, 1)),
  });
  return faces;
}
