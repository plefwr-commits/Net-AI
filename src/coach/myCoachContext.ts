// What the coach knows about today (Stage 32), from Home's data: numbers and
// food names only, never the person's name, and calories only when Home shows
// them.

import type { CoachContext } from '@core/coachChat.ts';
import { toAppDay, weekStart } from '@core/days.ts';
import type { HomeState } from '@core/homeState.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import { allXp, levelFor } from '@core/levels.ts';
import type { LocalDate } from '@core/types.ts';

import { dayPart } from '@/home/feedOrder.ts';

export function myCoachContext(input: {
  today: LocalDate;
  appMinutes: number;
  merged: MergedHome;
  state: HomeState;
  timeZone: string;
  showCalories: boolean;
  waterGlasses: number;
}): CoachContext {
  const { today, merged, state } = input;
  const week = weekStart(today);
  const inWeek = (d: LocalDate) => d >= week && d <= today;
  const target = state.targets.proteinG;
  const foodsToday = [...merged.meals.values()]
    .filter((m) => toAppDay(m.loggedAt, input.timeZone).date === today)
    .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))
    .map((m) => m.foodName)
    .slice(0, 8);
  return {
    today,
    dayPart: dayPart(input.appMinutes),
    proteinG: Math.round(state.today.proteinG),
    proteinTargetG: Math.round(target),
    meals: state.today.mealCount,
    foodsToday,
    calories: input.showCalories ? { eaten: Math.round(state.today.calories), max: Math.round(state.targets.calories), mode: state.targets.mode } : null,
    streak: state.streak.current,
    loggedToday: state.today.mealCount > 0,
    level: levelFor(allXp(merged)).level,
    loggedDaysWeek: merged.days.filter((d) => inWeek(d.date) && d.mealCount > 0).length,
    proteinDaysWeek: merged.days.filter((d) => inWeek(d.date) && d.mealCount > 0 && target > 0 && d.proteinG >= target).length,
    powerUpsWeek: merged.workoutDays.filter((w) => inWeek(w.date)).reduce((n, w) => n + Math.max(w.count, 0), 0),
    waterGlasses: input.waterGlasses,
  };
}
