// Why do I feel like this?: everything the page needs, from what the phone
// already has. Nothing is requested.

import { useEffect } from 'react';

import { dayNumber, toAppDay } from '@core/days.ts';
import { daysSinceShot } from '@core/glp1.ts';
import { kindLately, kindThing } from '@core/kindness.ts';
import type { WhyInput, WhyVote } from '@core/why.ts';

import { type FoodsToday, useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { useGlp1 } from '@/glp1/glp1.ts';
import { loadWater, useWater } from '@/health/water.ts';
import { appNow } from '@/lib/time.ts';
import { type KindData, useKind } from '@/kind/kind.ts';

import { useWhyVotes } from './why.ts';

export interface WhyNow {
  foods: FoodsToday;
  /** Still reading her days. */
  waiting: boolean;
  input: WhyInput;
  votes: readonly WhyVote[];
  kind: KindData;
  /** The small thing for a day with no clue. */
  anyThing: ReturnType<typeof kindThing>;
}

/** Null without a profile. */
export function useWhy(): WhyNow | null {
  const foods = useFoodsNow();
  const glp1 = useGlp1();
  const { votes, loaded } = useWhyVotes();
  const { loaded: kindLoaded, ...kind } = useKind();
  const date = foods?.today ?? appNow().date;
  const glasses = useWater(date);
  useEffect(() => {
    void loadWater(date);
  }, [date]);
  if (!foods) return null;
  const { profile, data, today, minutes, cycle, cycleNow, change, baby, babyPlan, now, timeZone } = foods;
  return {
    foods,
    waiting: foods.waiting || !loaded || !kindLoaded,
    input: {
      today,
      minutes,
      feels: data.days,
      meals: foods.meals.map((m) => ({ ...toAppDay(m.loggedAt, timeZone), foodName: m.foodName })),
      workouts: foods.workouts,
      cycle: cycleNow ? { now: cycleNow, cycleDays: cycle.cycleDays, periodDays: cycle.periodDays, starts: cycle.starts, symptoms: cycle.symptoms } : null,
      changes: change?.days ?? null,
      baby: baby.now,
      either: profile.pregnantOrBreastfeeding === true && babyPlan === null,
      daysSinceShot: glp1.on && glp1.form === 'weekly' && glp1.shotDay !== null ? daysSinceShot(today, glp1.shotDay) : null,
      glasses,
      week: now.week,
      fiberTargetG: now.fiberTarget,
    },
    votes,
    kind,
    anyThing: kindThing({ day: now.day, minutes, dayNumber: dayNumber(today), turn: 0, lately: kindLately(kind.days, today) }),
  };
}
