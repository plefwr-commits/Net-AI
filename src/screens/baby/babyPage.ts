// Better help 3: which tips and which "when to call" lines the baby page shows
// at each stage.

import type { BabyNow } from '@core/baby.ts';

import { copy } from '@/copy/en-US.ts';

export interface Tip {
  title: string;
  body: string;
}

/** From about here on she knows how much her baby usually moves. */
const MOVES_FROM_WEEK = 24;

type Now = Exclude<BabyNow, { kind: 'ended' }>;

export function babyTips(now: Now): readonly Tip[] {
  const t = copy.baby;
  if (now.kind === 'born') return now.feeding ? [t.feedingTip, ...t.tips[now.stage]] : t.tips[now.stage];
  // Weeks after the date with no word, no stage is assumed. Without a date, it's most likely early.
  return now.longPast ? [] : t.tips[now.stage ?? 'first'];
}

export function babyDoctor(now: Now): readonly string[] {
  if (now.kind === 'born') return copy.feelGood.pages.baby.doctor;
  // Weeks after the date with no word, nothing here takes for granted how things are.
  const moves = !now.longPast && (now.week === null || now.week >= MOVES_FROM_WEEK);
  const [first, ...rest] = copy.baby.doctorPregnant;
  return moves ? [first, copy.baby.doctorMoves, ...rest] : copy.baby.doctorPregnant;
}
