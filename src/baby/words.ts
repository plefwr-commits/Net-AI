// Better help 3: where she is, in words. Today, the Health tab and the baby page
// all say it the same way.

import type { BabyNow } from '@core/baby.ts';

import { copy } from '@/copy/en-US.ts';

const WEEK = 7;
/** Weeks for the first twelve, then months. */
const WEEKS_UNTIL = 12 * WEEK;
const MONTH = 30.44;
const YEAR = 365;

/** "22 weeks pregnant", "Your baby is 5 weeks old". */
export function stageTitle(now: Exclude<BabyNow, { kind: 'ended' }>): string {
  const t = copy.baby;
  if (now.kind === 'born') {
    if (now.days < WEEK) return t.babyNew;
    if (now.days < WEEKS_UNTIL) return t.babyWeeks(Math.floor(now.days / WEEK));
    return now.days > YEAR ? t.babyYear : t.babyMonths(Math.max(2, Math.floor(now.days / MONTH)));
  }
  if (now.longPast) return t.longPastTitle;
  if (now.dueNow) return t.dueNowTitle;
  return now.week === null ? t.noDateTitle : t.weeks(now.week);
}

/** The line under the baby page's name in a list, or null while there's nothing to say yet. */
export function weekLine(now: BabyNow | null): string | null {
  if (!now || now.kind === 'ended' || (now.kind === 'expecting' && (now.week === null || now.dueNow))) return null;
  return `${stageTitle(now)}.`;
}

/** What goes under it on Today. */
export function stageLine(now: Exclude<BabyNow, { kind: 'ended' }>): string {
  const t = copy.baby;
  if (now.kind === 'born') return now.days > YEAR ? copy.feelGood.topics.baby.detail : t.todayLine(t.stages[now.stage]);
  if (now.dueNow) return t.dueNowRow;
  return now.stage ? t.todayLine(t.stages[now.stage]) : t.noDateLine;
}

/** The part of a pregnancy or of the first year she's in, or null when there's none to name. */
export function stageName(now: Exclude<BabyNow, { kind: 'ended' }>): string | null {
  if (now.kind === 'born') return now.days > YEAR ? null : copy.baby.stages[now.stage];
  return now.stage && !now.dueNow ? copy.baby.stages[now.stage] : null;
}
