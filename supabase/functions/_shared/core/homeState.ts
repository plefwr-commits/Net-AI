// Everything Home shows, computed from one snapshot. The `home` Edge Function
// runs this on the server for the single Home request, and the app runs it
// again after each optimistic change so the orb, ring and streak never wait.

import { checkinDue, yesterdayLine, type YesterdayLine } from './checkin.ts';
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
import { type CareSignal, careSignal, underfueledNudge, type UnderfueledNudge } from './underfueled.ts';
import { burnOnDay, DEFAULT_BURN_SHARE, workoutBonusKcal, type WorkoutRecord } from './workouts.ts';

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
  /** App days whose morning check-in is used up. */
  checkinDays?: readonly LocalDate[];
  /** The app day Setup finished (no check-in that day); null if unknown. */
  signupDay?: LocalDate | null;
  /** Logged workouts (Stage 3); today's add to today's max. */
  workouts?: readonly Pick<WorkoutRecord, 'date' | 'burnLogged'>[];
}

/** What the morning check-in says. */
export interface CheckinContent {
  date: LocalDate;
  yesterday: YesterdayLine;
}

export interface HomeState {
  /** Today's numbers, with today's workout bonus already added to the calories. */
  targets: Targets;
  /** Calories today's workouts added to the max (or target). */
  workoutBonus: number;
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
  /** This app day's check-in is still to be used (Home uses it up on this open, shown or not). */
  checkinDue: boolean;
  /** Filled in when `moment` is the check-in. */
  checkin: CheckinContent | null;
  /** Stage 45: most of the last few full days ran light (the safety net). */
  care: CareSignal | null;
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
  const base = computeTargets(snapshot.profile, todayDate);
  const workoutBonus = workoutBonusKcal(
    burnOnDay(snapshot.workouts ?? [], todayDate),
    snapshot.profile.burnShare ?? DEFAULT_BURN_SHARE,
  );
  const targets: Targets = workoutBonus > 0 ? { ...base, calories: base.calories + workoutBonus } : base;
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
  const recapWeek = recapToShow(now, new Set(snapshot.recapWeeks));
  // A week with nothing logged (the one before they started, or a break) has no story to tell: never four zeros.
  const recapWeekStart = recapWeek && snapshot.days.some((d) => d.mealCount > 0 && d.date >= recapWeek && d.date <= addDays(recapWeek, 6)) ? recapWeek : null;
  const due = checkinDue({ now, signupDay: snapshot.signupDay ?? null, usedDays: snapshot.checkinDays ?? [] });

  const moment = pickMoment(
    {
      milestone: pendingMilestone,
      recapWeekStart,
      checkinDate: due ? todayDate : null,
      proteinWinDate: proteinWin ? todayDate : null,
    },
    context,
  );
  const floorKcal = safeFloorKcal(snapshot.profile.sex);
  const yesterdayDate = addDays(todayDate, -1);
  const nudge = underfueledNudge({
    now,
    today: byDate.get(todayDate),
    yesterday: byDate.get(yesterdayDate),
    floorKcal,
    seen: new Set(snapshot.nudgeDays),
  });

  return {
    targets,
    workoutBonus,
    today,
    calorie: calorieState(targets.mode, targets.calories, today.calories),
    orb: orbState(targets.calories, today.calories),
    protein: proteinState(targets.proteinG, today.proteinG),
    proteinRingFill: proteinRingFill(targets.proteinG, today.proteinG),
    streak,
    swapCount: snapshot.swapCount,
    // While this morning's check-in is still to come, it carries the "Yesterday" nudge.
    nudge: due && nudge?.when === 'yesterday' ? null : nudge,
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
    checkinDue: due,
    checkin:
      moment?.type === 'checkin'
        ? {
            date: todayDate,
            yesterday: yesterdayLine({
              yesterday: byDate.get(yesterdayDate),
              proteinTargetG: targets.proteinG,
              floorKcal,
              lightAlreadySaid: snapshot.nudgeDays.includes(yesterdayDate),
              currentStreak: streak.current,
            }),
          }
        : null,
    care: careSignal({ today: todayDate, byDate, floorKcal }),
  };
}
