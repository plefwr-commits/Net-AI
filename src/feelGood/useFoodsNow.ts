// Women part 1: today's foods for the screens beyond Today (Foods for today,
// the nutrients page, the pages of help). Today works the same thing out from
// the data it already has.

import { type BabyNow, type BabyPlan, type BabySign, babyNeeds } from '@core/baby.ts';
import { toAppDay } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import type { CycleNow } from '@core/cycle.ts';
import type { MealRecord } from '@core/meals.ts';
import type { RecipePrefs } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { followedBaby, useBaby } from '@/baby/baby.ts';
import { memoryPicks, useCoachMemory } from '@/coach/coachMemory.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { usePlan, usePlanLoaded } from '@/cook/weekPlan.ts';
import { type CycleData, followedCycle, monthDay, useCycle } from '@/cycle/cycle.ts';
import { useDinner } from '@/dinner/dinner.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useTaste } from '@/learn/taste.ts';
import { type HerMealsData, useHerMeals } from '@/meal/herMeals.ts';
import { herSetup } from '@/meal/mealsNow.ts';
import { useMove } from '@/move/move.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { type ChangeNow, changeNow } from '@/perimenopause/changeNow.ts';
import { followsChange, useChanges } from '@/perimenopause/perimenopause.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';

import { type BabyToday, babySaid } from './body.ts';
import { type FeelGoodData, inHerStage, useFeelGood } from './feelGood.ts';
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
  /** Today's protein so far, and what the day is after. */
  protein: { eatenG: number; targetG: number };
  /** The day in numbers, for asking the AI for a dish that fits it. */
  numbers: { kcal: number; proteinG: number; workoutBonusKcal: number };
  /** Calories stay tucked away with "Protein only", and while Today shows "Go easy on yourself". */
  showCalories: boolean;
  /** The meals and workouts it was worked out from (the last five weeks). */
  meals: readonly MealRecord[];
  workouts: readonly WorkoutRecord[];
  timeZone: string;
  cycle: CycleData;
  /** Where they are in their cycle, while they follow it. */
  cycleNow: CycleNow | null;
  /** Her days with hot flashes, while she follows them. */
  change: ChangeNow | null;
  /** What she said about a pregnancy or a new baby, as it was saved. */
  babyPlan: BabyPlan | null;
  /** Where she is now, while she follows it, with her days. */
  baby: BabyToday & { now: Exclude<BabyNow, { kind: 'ended' }> | null; signs: readonly BabySign[] };
  /** Her stage: what she leaves out for now and the plates she picked. */
  herMeals: HerMealsData;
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
  const babyData = useBaby();
  const move = useMove();
  const herMeals = useHerMeals();
  const dinner = useDinner();
  const { date: today, minutes } = toAppDay(nowMs, timeZone);
  const plan = usePlan(today);
  const planLoaded = usePlanLoaded();
  if (!profile) return null;
  const { merged, state } = homeNow(profile, home.server, ops, timeZone, nowMs);
  const where = followedCycle(cycle, today, profile.pregnantOrBreastfeeding);
  const prefs = coachPrefs(profile, learning.on ? learning.taste.proteins.map((p) => p.key) : [], memoryPicks(memory), data.topics, herMeals.notNow);
  const meals = [...merged.meals.values()];
  const change = followsChange(data.topics, profile) ? changeNow({ days: changes.days, meals, timeZone, today }) : null;
  const babyAt = followedBaby(babyData.plan, data.topics, profile, today);
  const signs = babyAt ? babySaid(babyData.days, today) : [];
  // Only her plates need these, so nobody else's screen waits for them.
  const waitingForPlates = inHerStage(profile, data.topics) && !(move.loaded && herMeals.loaded && dinner.loaded && planLoaded);
  return {
    profile,
    waiting: waiting || !data.loaded || !cycle.loaded || !changes.loaded || !babyData.loaded || waitingForPlates,
    data,
    prefs,
    nowMs,
    today,
    minutes,
    protein: { eatenG: state.today.proteinG, targetG: state.targets.proteinG },
    numbers: { kcal: state.today.calories, proteinG: state.today.proteinG, workoutBonusKcal: state.workoutBonus },
    showCalories: profile.calorieView !== 'protein_only' && state.care === null,
    meals,
    workouts: [...merged.workouts.values()],
    timeZone,
    cycle,
    cycleNow: where,
    change,
    babyPlan: babyData.plan,
    baby: { now: babyAt, days: babyData.days, signs },
    herMeals,
    now: foodsNow({
      days: days ?? data.days,
      topics: data.topics,
      meals,
      timeZone,
      today,
      minutes,
      prefs,
      maintainCalories: state.targets.maintainCalories,
      pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
      month: monthDay(cycle, where, today),
      change,
      baby: babyNeeds(signs),
      her: herSetup({
        profile,
        topics: data.topics,
        babyPlan: babyData.plan,
        babyDays: babyData.days,
        feels: days ?? data.days,
        changeDays: changes.days,
        starts: cycle.starts,
        workouts: [...merged.workouts.values()],
        move,
        today,
        proteinG: state.targets.proteinG,
        plan,
        dinner: dinner.record,
        data: herMeals,
      }),
    }),
  };
}
