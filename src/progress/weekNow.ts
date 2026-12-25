// What Progress opens with, out of what the phone already has: the week's
// sentence, the numbers beside it and one next step. Nothing is requested, sent
// or counted.

import { toAppDay } from '@core/days.ts';
import { healthScore, TIE_ORDER } from '@core/health.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import type { HomeState } from '@core/homeState.ts';
import type { KindDay } from '@core/kindness.ts';
import { alsoThisWeek, lowFeeling, type StoryInput, weekStep, type WeekStep, weekStory, type WeekStory } from '@core/weekStory.ts';
import { currentTest, testNow, type WeekTest } from '@core/weekTest.ts';
import { wellScore } from '@core/wellScore.ts';

import type { DayCheckin } from '@/checkin/dayCheckin.ts';
import { feelGoodOn, isExpecting } from '@/feelGood/feelGood.ts';
import type { FoodsToday } from '@/feelGood/useFoodsNow.ts';
import { nutrientFood, wellInput } from '@/health/score.ts';
import { testInput } from '@/why/testInput.ts';

export interface WeekNow {
  story: WeekStory;
  also: ReturnType<typeof alsoThisWeek>;
  step: WeekStep;
  /** The test that's going, or has its answer. */
  test: WeekTest | null;
  /** The idea for a step about iron, calcium or fiber. */
  food: string | null;
}

export function weekNow(input: {
  foods: FoodsToday;
  merged: MergedHome;
  state: HomeState;
  kind: readonly KindDay[];
  mornings: Record<string, DayCheckin>;
  tests: readonly WeekTest[];
  numbersOff: boolean;
  flips: number;
}): WeekNow {
  const { foods, merged, state, kind, mornings, numbersOff } = input;
  const { profile, today, timeZone, data, meals, workouts } = foods;
  const checksIn = feelGoodOn(data.on, profile.sex);
  const light = state.care !== null;
  const movedOn = new Set(merged.workoutDays.filter((d) => d.count > 0).map((d) => d.date));
  const about: StoryInput = {
    today,
    since: profile.createdAt ? toAppDay(Date.parse(profile.createdAt), timeZone).date : today,
    days: merged.days,
    proteinTargetG: state.targets.proteinG,
    movedOn,
    feels: checksIn ? data.days : null,
    kind: checksIn ? kind : null,
    numbersOff,
    light,
  };
  const story = weekStory(about);

  const test = checksIn ? currentTest(input.tests) : null;
  const going = test ? testNow(test, testInput({ foods, input: { fiberTargetG: foods.now.fiberTarget, cycle: null }, kind: { days: [...kind] } })) : null;
  const toTick = going?.state === 'on' && going.days.some((d) => d.when === 'today' && !d.did);

  const health = { profile, today, days: merged.days, meals, workouts, timeZone, focus: profile.focus };
  const hadProtein = state.targets.proteinG > 0 && state.today.proteinG >= state.targets.proteinG;
  const well = { foods: foods.now, prefs: foods.prefs, feels: data.days, kind, mornings, expecting: isExpecting(profile, data.topics) };
  const step = weekStep({
    story: story.key,
    light,
    numbersOff,
    test: going === null ? null : going.state === 'ready' ? 'ready' : toTick ? 'tick' : 'going',
    low: checksIn ? lowFeeling(data.days, today) : null,
    next: checksIn
      ? { kind: 'well', next: wellScore(wellInput(health, well)).next }
      : {
          kind: 'plain',
          parts: healthScore(health).parts,
          order: TIE_ORDER[profile.focus ?? 'none'],
          done: {
            showingUp: merged.days.some((d) => d.date === today && d.mealCount > 0),
            protein: hadProtein,
            spread: hadProtein,
            moving: movedOn.has(today) || mornings[today]?.dayType === 'rest',
          },
        },
  });
  return { story, also: alsoThisWeek({ ...about, flips: input.flips }, story), step, test, food: step.key === 'nutrients' ? nutrientFood(step.nutrient, today, well) : null };
}
