// Everything Home shows, computed from one snapshot. The `home` Edge Function
// runs this on the server for the single Home request, and the app runs it
// again after each optimistic change so the orb, ring and streak never wait.

import { addDays, type LocalDateTime } from './days.ts';
import { type MilestoneKey, milestoneStats, nextMilestone } from './milestones.ts';
import { type Moment, type MomentTrigger, pickMoment } from './moments.ts';
import { computeTargets, safeFloorKcal, type Targets } from './nutrition.ts';
import { proteinWinPending } from './proteinWin.ts';
import { buildRecap, recapToShow, type WeeklyRecap } from './recap.ts';
import {
  type CalorieState,
  calorieState,
  type OrbState,
  orbState,
  proteinRingFill,
  type ProteinState,
  proteinState,
} from './status.ts';
import { computeStreak, type StreakResult } from './streak.ts';
import type { BodyProfile, DayTotals, LocalDate } from './types.ts';
import { underfueledNudge, type UnderfueledNudge } from './underfueled.ts';

export interface HabitSnapshot {
  profile: BodyProfile;
  /** Every app day with at least one meal, bucketed in the device's current timezone. */
  days: readonly DayTotals[];
  /** Swaps chosen and logged (meal not deleted). */
  swapCount: number;
  milestonesShown: readonly MilestoneKey[];
  proteinWinDays: readonly LocalDate[];
  recapWeeks: readonly LocalDate[];
  nudgeDays: readonly LocalDate[];
}

export interface HomeState {
  targets: Targets;
  today: DayTotals;
  calorie: CalorieState;
  orb: OrbState;
  protein: ProteinState;
  proteinRingFill: number;
  streak: StreakResult;
  swapCount: number;
  nudge: UnderfueledNudge | null;
  moment: Moment | null;
  /** Filled in when `moment` is the weekly recap. */
  recap: WeeklyRecap | null;
}

export function emptyDay(date: LocalDate): DayTotals {
  return { date, mealCount: 0, calories: 0, proteinG: 0, rewardProteinG: 0, swapsMade: 0, firstLogMinutes: null };
}

/** `now` is an app-day time (toAppDay): the day starts at 2am local. */
export function computeHomeState(
  snapshot: HabitSnapshot,
  now: LocalDateTime,
  context: { trigger: MomentTrigger; alreadyShownThisOpen: boolean },
): HomeState {
  const todayDate = now.date;
  const targets = computeTargets(snapshot.profile, todayDate);
  const byDate = new Map(snapshot.days.map((d) => [d.date, d]));
  const today = byDate.get(todayDate) ?? emptyDay(todayDate);
  const streak = computeStreak(
    snapshot.days.filter((d) => d.mealCount > 0).map((d) => d.date),
    todayDate,
  );

  const pendingMilestone = nextMilestone(
    milestoneStats({
      days: snapshot.days,
      proteinTargetG: targets.proteinG,
      swapCount: snapshot.swapCount,
      bestStreak: streak.best,
    }),
    new Set(snapshot.milestonesShown),
  );
  const proteinWin = proteinWinPending({
    today: todayDate,
    todayRewardProteinG: today.rewardProteinG,
    targetG: targets.proteinG,
    celebratedDays: new Set(snapshot.proteinWinDays),
  });
  const recapWeekStart = recapToShow(now, new Set(snapshot.recapWeeks));

  const moment = pickMoment(
    {
      milestone: pendingMilestone,
      recapWeekStart,
      checkinDate: null,
      proteinWinDate: proteinWin ? todayDate : null,
    },
    context,
  );

  return {
    targets,
    today,
    calorie: calorieState(targets.mode, targets.calories, today.calories),
    orb: orbState(targets.calories, today.calories),
    protein: proteinState(targets.proteinG, today.proteinG),
    proteinRingFill: proteinRingFill(targets.proteinG, today.proteinG),
    streak,
    swapCount: snapshot.swapCount,
    nudge: underfueledNudge({
      now,
      today: byDate.get(todayDate),
      yesterday: byDate.get(addDays(todayDate, -1)),
      floorKcal: safeFloorKcal(snapshot.profile.sex),
      seen: new Set(snapshot.nudgeDays),
    }),
    moment,
    recap:
      moment?.type === 'weekly_recap'
        ? buildRecap({
            weekStart: moment.weekStart,
            days: snapshot.days,
            proteinTargetG: targets.proteinG,
            currentStreak: streak.current,
          })
        : null,
  };
}
