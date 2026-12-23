// Women part 1: today's foods for the screens beyond Today (Foods for today,
// the nutrients page, the pages of help). Today works the same thing out from
// the data it already has.

import { toAppDay } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import type { CycleNow } from '@core/cycle.ts';
import type { RecipePrefs } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';

import { memoryPicks, useCoachMemory } from '@/coach/coachMemory.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { type CycleData, followedCycle, monthDay, useCycle } from '@/cycle/cycle.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useTaste } from '@/learn/taste.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { type ChangeNow, changeNow } from '@/perimenopause/changeNow.ts';
import { followsChange, useChanges } from '@/perimenopause/perimenopause.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';

import { type FeelGoodData, useFeelGood } from './feelGood.ts';
import { type FoodsNow, foodsNow } from './today.ts';

const MINUTE_MS = 60_000;

export interface FoodsToday {
  profile: Profile;
  /** Still reading this account's meals or answers for the first time. */
  waiting: boolean;
  data: FeelGoodData;
  prefs: RecipePrefs;
  nowMs: number;
  today: LocalDate;
  minutes: number;
  now: FoodsNow;
  cycle: CycleData;
  /** Where they are in their cycle, while they follow it. */
  cycleNow: CycleNow | null;
  /** Her days with hot flashes, while she follows them. */
  change: ChangeNow | null;
}

/** Null without a profile. `days` stands in for the saved answers (a page of help has its own needs). */
export function useFoodsNow(days?: readonly FeelGoodDay[]): FoodsToday | null {
  const profile = useProfile();
  const home = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const learning = useTaste();
  const memory = useCoachMemory();
  const data = useFeelGood();
  const cycle = useCycle();
  const changes = useChanges();
  if (!profile) return null;
  const { merged, state } = homeNow(profile, home.server, ops, timeZone, nowMs);
  const { date: today, minutes } = toAppDay(nowMs, timeZone);
  const where = followedCycle(cycle, today, profile.pregnantOrBreastfeeding);
  const prefs = coachPrefs(profile, learning.on ? learning.taste.proteins.map((p) => p.key) : [], memoryPicks(memory), data.topics);
  const change = followsChange(data.topics, profile) ? changeNow({ days: changes.days, meals: [...merged.meals.values()], timeZone, today }) : null;
  return {
    profile,
    waiting: waiting || !data.loaded || !cycle.loaded || !changes.loaded,
    data,
    prefs,
    nowMs,
    today,
    minutes,
    cycle,
    cycleNow: where,
    change,
    now: foodsNow({
      days: days ?? data.days,
      topics: data.topics,
      meals: [...merged.meals.values()],
      timeZone,
      today,
      minutes,
      prefs,
      maintainCalories: state.targets.maintainCalories,
      pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
      month: monthDay(cycle, where, today),
      change,
    }),
  };
}
