// Quests on the phone: which one just ticked off (it pops), and whether all
// three just finished (confetti). The first look at a day is the baseline, so
// opening the app with quests already done never replays them.

import type { LocalDate } from '@core/types.ts';
import { allDone, type Quest, type QuestKey } from '@core/quests.ts';
import type { WeekChallenge, WeekChallengeKey } from '@core/weekChallenge.ts';

import { track } from '@/analytics/index.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { createStore } from '@/state/store.ts';

export const questPopStore = createStore<{ key: QuestKey; at: number } | null>(null);
export const questsCelebrateStore = createStore<{ date: LocalDate; at: number } | null>(null);

let seen: { date: LocalDate; done: Set<QuestKey>; all: boolean } | null = null;

export function noteQuests(date: LocalDate, quests: readonly Quest[]): void {
  const done = new Set(quests.filter((q) => q.done).map((q) => q.key));
  const all = allDone(quests);
  if (!seen || seen.date !== date) {
    seen = { date, done, all };
    return;
  }
  const fresh = [...done].filter((key) => !seen?.done.has(key));
  for (const key of fresh) {
    questPopStore.set({ key, at: Date.now() });
    playHaptic('select');
    track('quest_done', { quest: key });
  }
  if (all && !seen.all) {
    questsCelebrateStore.set({ date, at: Date.now() });
    playHaptic('proteinWin');
    playSound('quests');
    track('quests_all_done');
  } else if (fresh.length > 0) {
    playSound('quest');
  }
  seen = { date, done, all };
}

export function resetQuestState(): void {
  seen = null;
  seenWeek = null;
  weekDoneStore.set(null);
  questPopStore.set(null);
  questsCelebrateStore.set(null);
}

// ---------------------------------------------------------------- the week's challenge

/** The week whose challenge just finished (celebrated once). */
export const weekDoneStore = createStore<{ weekStart: LocalDate; key: WeekChallengeKey } | null>(null);
let seenWeek: { weekStart: LocalDate; done: boolean } | null = null;

export function noteWeekChallenge(challenge: WeekChallenge): void {
  if (!seenWeek || seenWeek.weekStart !== challenge.weekStart) {
    seenWeek = { weekStart: challenge.weekStart, done: challenge.done };
    return;
  }
  if (challenge.done && !seenWeek.done) {
    weekDoneStore.set({ weekStart: challenge.weekStart, key: challenge.key });
    track('week_challenge_done', { challenge: challenge.key });
  }
  seenWeek = { weekStart: challenge.weekStart, done: challenge.done };
}
