// What a 7-day test, and what her better days share, are worked out from: out of
// what "Why do I feel like this?" already has. Nothing is requested.

import { addDays } from '@core/days.ts';
import type { TestInput } from '@core/weekTest.ts';
import type { WhyInput } from '@core/why.ts';

import { useCheckins } from '@/checkin/dayCheckin.ts';
import { feelDays, type FeelNow, feelNow, useFeel } from '@/feel/feel.ts';
import { nightsOf } from '@/feelGood/feelGood.ts';
import type { FoodsToday } from '@/feelGood/useFoodsNow.ts';
import type { KindData } from '@/kind/kind.ts';

import type { WhyNow } from './useWhy.ts';

/** Two weeks of test at most, a wait for normal days, and the two weeks before. */
const LOOK_DAYS = 35;

export function testInput({ foods, input, kind }: { foods: FoodsToday; input: Pick<WhyInput, 'fiberTargetG' | 'cycle'>; kind: Pick<KindData, 'days'> }): TestInput {
  return {
    today: foods.today,
    feels: foods.data.days,
    days: feelDays({
      meals: foods.meals,
      workouts: foods.workouts,
      checkins: {},
      timeZone: foods.timeZone,
      from: addDays(foods.today, -LOOK_DAYS),
      to: foods.today,
      proteinTargetG: foods.protein.targetG,
      fiberTargetG: input.fiberTargetG,
    }),
    breaths: new Set(kind.days.filter((d) => d.breath).map((d) => d.date)),
    cycle: input.cycle,
  };
}

/** What her better days share, and the experiments she ran in the Food and feel lab before tests lived here. */
export function useBetterDays(why: WhyNow | null): FeelNow | null {
  const { checks, runs } = useFeel();
  const checkins = useCheckins();
  if (!why) return null;
  const { foods, input } = why;
  return feelNow({
    checks,
    runs,
    meals: foods.meals,
    workouts: foods.workouts,
    checkins,
    nights: nightsOf(foods.data.days),
    timeZone: foods.timeZone,
    today: foods.today,
    proteinTargetG: foods.protein.targetG,
    fiberTargetG: input.fiberTargetG,
  });
}
