// Her stage: what today's workout is made from, and the gentle week around it.
// Today's row, the help pages, the workout screen and her week all read it from
// here, so they never disagree. It only puts together what this phone already
// knows, and sends none of it anywhere.

import { type BabyDay, type BabyNow, type BabyPlan, CALL_SIGNS } from '@core/baby.ts';
import { dayNumber, daysBetween, toAppDay } from '@core/days.ts';
import type { FeelGoodDay, HelpTopic } from '@core/feelGood.ts';
import { type ChangeDay, isHotDay } from '@core/perimenopause.ts';
import { type Aim, aimsFor, asksFirst, type Her, minutesFor, minutesToday, moveOn, moveStage, type MoveStage, stageGroup, type StageGroup, todaySigns } from '@core/stageMoves.ts';
import type { LocalDate } from '@core/types.ts';
import { planDates } from '@core/weekPlan.ts';
import type { WorkoutPlace } from '@core/workoutIdeas.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { followedBaby, useBaby } from '@/baby/baby.ts';
import { useCycle } from '@/cycle/cycle.ts';
import { babySaid } from '@/feelGood/body.ts';
import { useFeelGood } from '@/feelGood/feelGood.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { followsChange, useChanges } from '@/perimenopause/perimenopause.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';

import { type MoveData, useMove } from './move.ts';

const MINUTE_MS = 60_000;

type Baby = Exclude<BabyNow, { kind: 'ended' }>;

export interface MovesInput {
  profile: Pick<Profile, 'sex' | 'pregnantOrBreastfeeding'>;
  topics: readonly HelpTopic[];
  babyPlan: BabyPlan | null;
  /** What she noted each day of a pregnancy or with a new baby. */
  babyDays: readonly BabyDay[];
  /** Her check-ins. */
  feels: readonly FeelGoodDay[];
  /** Her days with hot flashes and achy joints, while she follows them. */
  changeDays: readonly ChangeDay[];
  /** The days her periods started, newest first. */
  starts: readonly LocalDate[];
  workouts: readonly Pick<WorkoutRecord, 'date' | 'activity'>[];
  move: MoveData;
  today: LocalDate;
}

/** One day's workout: today's, or one still to come. */
export interface MovesNow {
  date: LocalDate;
  stage: MoveStage;
  group: StageGroup;
  baby: Baby | null;
  her: Her;
  /** Still to answer: has her doctor or midwife said yes? */
  ask: boolean;
  /** She noted a headache or swelling today: a call comes before a workout. */
  call: boolean;
  aims: Aim[];
  /** What suits the day. */
  aim: Aim;
  /** A day to rest. The workout that's there is a soft one, for if she feels like it. */
  rest: boolean;
  lengths: readonly number[];
  minutes: number;
  place: WorkoutPlace;
  /** She has moved that day already. */
  done: boolean;
  /** Said on Today, or kept to the page: not in the first week after a birth, and not weeks past a due date. */
  onToday: boolean;
}

const FIRST_WEEK = 7;

type StageInput = Pick<MovesInput, 'profile' | 'topics' | 'babyPlan' | 'starts' | 'today'> & { move: Pick<MoveData, 'easyOn'> };

/** Where she is on a day, or null for everyone else. Her moves and her meals both go by it. */
export function stageOn(input: StageInput, date: LocalDate): { stage: MoveStage; baby: Baby | null } | null {
  const { profile, topics, babyPlan, starts } = input;
  const baby = followedBaby(babyPlan, topics, profile, date);
  // Once she has put a pregnancy away, nothing here brings it back.
  const ended = babyPlan?.kind === 'ended';
  const last = starts[0] ?? null;
  const stage = moveStage({
    baby,
    pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding && !ended,
    change: followsChange(topics, profile),
    sincePeriod: last === null ? null : daysBetween(last, date),
    csection: input.move.easyOn.includes('csection'),
  });
  if (stage) return { stage, baby };
  // A day ahead that is past the baby's first year still goes by today.
  return date === input.today ? null : stageOn(input, input.today);
}

/** Null for everyone whose workouts are the app's usual ones. */
function movesOn(input: MovesInput, date: LocalDate): MovesNow | null {
  const { move } = input;
  const at = stageOn(input, date);
  if (!at) return null;
  const { stage, baby } = at;
  const group = stageGroup(stage);
  const asks = asksFirst(stage);
  const answer = move.cleared?.group === group ? move.cleared : null;
  const noted = baby ? babySaid(input.babyDays, date) : [];
  const change = input.changeDays.find((d) => d.date === date) ?? null;
  const signs = todaySigns({ answers: input.feels.find((d) => d.date === date) ?? null, baby: noted, hot: isHotDay(change), achy: change?.signs.includes('achy') ?? false });
  const her: Her = { stage, easyOn: move.easyOn, gear: move.gear, signs, cleared: !asks || answer?.yes === true };
  const before = input.workouts.filter((w) => w.date < date);
  const daysAgo = (list: typeof before) => list.map((w) => daysBetween(w.date, date));
  const daysSinceBirth = baby?.kind === 'born' ? baby.days : null;
  const lengths = minutesFor(stage, daysSinceBirth);
  const call = group === 'expecting' && noted.some((s) => CALL_SIGNS.includes(s));
  const onToday = !(daysSinceBirth !== null && daysSinceBirth < FIRST_WEEK) && !(baby?.kind === 'expecting' && baby.longPast);
  const day = moveOn(her, {
    moved: daysAgo(before),
    strength: daysAgo(before.filter((w) => w.activity === 'strength')),
    dayNumber: dayNumber(date),
    daysSinceBirth,
    wish: move.wishes.find((w) => w.date === date)?.wish ?? null,
  });
  const rest = day.rest || call || !onToday;
  // A hard day starts short, whatever she picked last time, and so does the soft one on a day of rest.
  const short = signs.length > 0 || rest;
  return {
    date,
    stage,
    group,
    baby,
    her,
    ask: asks && answer === null,
    call,
    aims: aimsFor(her),
    aim: day.aim,
    rest,
    lengths,
    minutes: short ? lengths[0]! : move.minutes !== null && lengths.includes(move.minutes) ? move.minutes : minutesToday(lengths, signs),
    place: move.place,
    done: input.workouts.some((w) => w.date === date),
    onToday,
  };
}

/**
 * Today and the six days after, as they come if each day goes the way it looks
 * now. A day that goes another way is never owed: tomorrow this is worked out
 * again from what she really did. Empty for everyone else.
 */
export function movesWeek(input: MovesInput): MovesNow[] {
  const workouts = input.workouts.filter((w) => w.date <= input.today);
  const week: MovesNow[] = [];
  for (const date of planDates(input.today)) {
    const day = movesOn({ ...input, workouts }, date);
    if (!day) return [];
    week.push(day);
    if (!day.done && !day.rest) workouts.push({ date, activity: day.aim === 'strong' ? 'strength' : 'yoga' });
  }
  return week;
}

/** For screens beyond Today, which works it out from the data it already has. */
export function useMovesNow(): { waiting: boolean; moves: MovesNow | null; week: MovesNow[] } {
  const profile = useProfile();
  const home = useHomeData();
  const homeWaiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const data = useFeelGood();
  const cycle = useCycle();
  const changes = useChanges();
  const baby = useBaby();
  const move = useMove();
  // None of this is for him, so his screen never waits for it.
  if (!profile || profile.sex === 'male') return { waiting: false, moves: null, week: [] };
  const today = toAppDay(nowMs, timeZone).date;
  const { merged } = homeNow(profile, home.server, ops, timeZone, nowMs);
  const week = movesWeek({
    profile,
    topics: data.topics,
    babyPlan: baby.plan,
    babyDays: baby.days,
    feels: data.days,
    changeDays: changes.days,
    starts: cycle.starts,
    workouts: [...merged.workouts.values()],
    move,
    today,
  });
  return {
    waiting: homeWaiting || !data.loaded || !cycle.loaded || !changes.loaded || !baby.loaded || !move.loaded,
    moves: week[0] ?? null,
    week,
  };
}
