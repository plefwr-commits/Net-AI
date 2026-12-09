// What the coach knows about today (Stage 32), from Home's data: numbers and
// food names only, never the person's name, and calories only when Home shows
// them. Stage 33 adds today's meal times (for the protein path), the last four
// weeks of meals (for what the coach noticed), and the coach's vibe. Stage 39
// adds the weeks' numbers for Sunday notes and this week's experiment. Stage 44
// adds the Food and feel lab running now and the clearest pattern. Stage 45
// adds numbers off and the safety net (calories are never sent while either is on).
// Stage 46 adds the GLP-1 companion when it's on: how it's taken, where in the
// shot week, and today's tummy check (never a dose).

import type { CoachCalm, CoachContext, CoachFeel, CoachVibe } from '@core/coachChat.ts';
import type { CoachGlp1 } from '@core/glp1.ts';
import type { CoachCycle } from '@core/cycle.ts';
import type { CoachMuscle } from '@core/muscle.ts';
import type { CoachRecovery } from '@core/recovery.ts';
import { coachInsights, coachPatterns, type Insight, INSIGHT_DAYS, type LoggedMeal } from '@core/coachMoves.ts';
import type { MemoryItem } from '@core/coachMemory.ts';
import { type Experiment, experimentProgress, type ExperimentProgress, type WeekData, type WeekWin } from '@core/coachWeek.ts';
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
  /** Stage 39: the last four weeks, for Sunday notes. */
  week: WeekData;
  /** This week's experiment and how far it's got. */
  experiment: ExperimentProgress | null;
  /** Dishes from the coach that got made, newest first (from its memory). */
  wins: WeekWin[];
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
  /** Sunday notes experiments (from the coach's memory). */
  experiments?: readonly Experiment[];
  /** What the coach remembers (for the dishes that worked). */
  memory?: readonly MemoryItem[];
  /** Stage 44: the Food and feel lab running now and the clearest pattern. */
  feel?: CoachFeel | null;
  /** Stage 45: numbers off, or the safety net is on. */
  calm?: CoachCalm | null;
  /** Stage 46: the GLP-1 companion, when it's on and set up. */
  glp1?: CoachGlp1 | null;
  /** Stage 47: cycle-aware mode, when it's on (never while pregnant or breastfeeding). */
  cycle?: CoachCycle | null;
  /** Stage 48: today is a recovery day, and the muscle streak (once they've lifted lately). */
  recovery?: CoachRecovery | null;
  muscle?: CoachMuscle | null;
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
  const workoutDates = merged.workoutDays.filter((w) => w.count > 0).map((w) => w.date);
  const insights = coachInsights({ meals: logged, workoutDates, targetG: target, today });
  const weekData: WeekData = {
    meals: logged,
    workoutDates,
    cookDates: merged.cookbook.flatMap((e) => (e.lastCookedAt ? [toAppDay(e.lastCookedAt, input.timeZone).date] : [])),
    targetG: Math.round(target),
  };
  const current = (input.experiments ?? []).find((e) => e.week === week) ?? null;
  const experiment = current ? experimentProgress(current, today, weekData) : null;
  const wins = (input.memory ?? []).flatMap((i): WeekWin[] => (i.kind === 'win' && i.dish && i.at ? [{ name: i.dish.name, proteinG: i.dish.proteinG, date: toAppDay(i.at, input.timeZone).date }] : []));

  const ctx: CoachContext = {
    today,
    dayPart: dayPart(input.appMinutes),
    proteinG: Math.round(state.today.proteinG),
    proteinTargetG: Math.round(target),
    meals: state.today.mealCount,
    foodsToday: mealsToday.map((m) => m.name).slice(0, 8),
    calories: input.showCalories && !input.calm?.numbersOff && !input.calm?.care ? { eaten: Math.round(state.today.calories), max: Math.round(state.targets.calories), mode: state.targets.mode } : null,
    streak: state.streak.current,
    loggedToday: state.today.mealCount > 0,
    level: levelFor(allXp(merged)).level,
    loggedDaysWeek: merged.days.filter((d) => inWeek(d.date) && d.mealCount > 0).length,
    proteinDaysWeek: merged.days.filter((d) => inWeek(d.date) && d.mealCount > 0 && target > 0 && d.proteinG >= target).length,
    powerUpsWeek: merged.workoutDays.filter((w) => inWeek(w.date)).reduce((n, w) => n + Math.max(w.count, 0), 0),
    waterGlasses: input.waterGlasses,
    vibe: input.vibe,
    patterns: coachPatterns(insights),
    experiment: experiment ? { key: experiment.key, done: experiment.done, target: experiment.target } : null,
    feel: input.feel ?? null,
    calm: input.calm?.numbersOff || input.calm?.care ? input.calm : null,
    glp1: input.glp1 ?? null,
    cycle: input.cycle ?? null,
    recovery: input.recovery ?? null,
    muscle: input.muscle ?? null,
  };
  return { ctx, appMinutes: input.appMinutes, mealsToday, insights, week: weekData, experiment, wins };
}
