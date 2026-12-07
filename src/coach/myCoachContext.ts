// What the coach knows about today (Stage 32), from Home's data: numbers and
// food names only, never the person's name, and calories only when Home shows
// them. Stage 33 adds today's meal times (for the protein path), the last four
// weeks of meals (for what the coach noticed), and the coach's vibe.

import type { CoachContext, CoachVibe } from '@core/coachChat.ts';
import { coachInsights, coachPatterns, type Insight, INSIGHT_DAYS, type LoggedMeal } from '@core/coachMoves.ts';
import { addDays, toAppDay, weekStart } from '@core/days.ts';
import type { HomeState } from '@core/homeState.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import { allXp, levelFor } from '@core/levels.ts';
import { mealProtein } from '@core/meals.ts';
import type { LocalDate } from '@core/types.ts';

import { dayPart } from '@/home/feedOrder.ts';

/** Today for the coach: what it sends the AI, plus what its moves use on the phone. */
export interface CoachDay {
  ctx: CoachContext;
  appMinutes: number;
  /** Today's meals, newest first. */
  mealsToday: { name: string; proteinG: number; minutes: number }[];
  insights: Insight[];
}

export function myCoachDay(input: {
  today: LocalDate;
  appMinutes: number;
  merged: MergedHome;
  state: HomeState;
  timeZone: string;
  showCalories: boolean;
  waterGlasses: number;
  vibe: CoachVibe;
}): CoachDay {
  const { today, merged, state } = input;
  const week = weekStart(today);
  const inWeek = (d: LocalDate) => d >= week && d <= today;
  const target = state.targets.proteinG;
  const from = addDays(today, -INSIGHT_DAYS);
  const logged: LoggedMeal[] = [...merged.meals.values()]
    .map((m) => {
      const at = toAppDay(m.loggedAt, input.timeZone);
      return { date: at.date, minutes: at.minutes, name: m.foodName, proteinG: mealProtein(m), loggedAt: m.loggedAt };
    })
    .filter((m) => m.date >= from && m.date <= today)
    .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))
    .map(({ date, minutes, name, proteinG }) => ({ date, minutes, name, proteinG }));
  const mealsToday = logged.filter((m) => m.date === today).map(({ name, proteinG, minutes }) => ({ name, proteinG: Math.round(proteinG), minutes }));
  const insights = coachInsights({ meals: logged, workoutDates: merged.workoutDays.filter((w) => w.count > 0).map((w) => w.date), targetG: target, today });

  const ctx: CoachContext = {
    today,
    dayPart: dayPart(input.appMinutes),
    proteinG: Math.round(state.today.proteinG),
    proteinTargetG: Math.round(target),
    meals: state.today.mealCount,
    foodsToday: mealsToday.map((m) => m.name).slice(0, 8),
    calories: input.showCalories ? { eaten: Math.round(state.today.calories), max: Math.round(state.targets.calories), mode: state.targets.mode } : null,
    streak: state.streak.current,
    loggedToday: state.today.mealCount > 0,
    level: levelFor(allXp(merged)).level,
    loggedDaysWeek: merged.days.filter((d) => inWeek(d.date) && d.mealCount > 0).length,
    proteinDaysWeek: merged.days.filter((d) => inWeek(d.date) && d.mealCount > 0 && target > 0 && d.proteinG >= target).length,
    powerUpsWeek: merged.workoutDays.filter((w) => inWeek(w.date)).reduce((n, w) => n + Math.max(w.count, 0), 0),
    waterGlasses: input.waterGlasses,
    vibe: input.vibe,
    patterns: coachPatterns(insights),
  };
  return { ctx, appMinutes: input.appMinutes, mealsToday, insights };
}
