// Her stage: what today's workout is made from. Today's row, the help pages and
// the workout screen all read it from here, so they never disagree. It only puts
// together what this phone already knows, and sends none of it anywhere.

import { type BabyNow, type BabyPlan, type BabySign, CALL_SIGNS } from '@core/baby.ts';
import { dayNumber, daysBetween, toAppDay } from '@core/days.ts';
import type { FeelGoodDay, HelpTopic } from '@core/feelGood.ts';
import { type Aim, aimsFor, aimToday, asksFirst, type Her, minutesFor, minutesToday, moveStage, type MoveStage, stageGroup, type StageGroup, todaySigns } from '@core/stageMoves.ts';
import type { LocalDate } from '@core/types.ts';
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
import type { ChangeDay } from '@core/perimenopause.ts';
import { isHotDay } from '@core/perimenopause.ts';

import { type MoveData, useMove } from './move.ts';

const MINUTE_MS = 60_000;

type Baby = Exclude<BabyNow, { kind: 'ended' }>;

export interface MovesInput {
  profile: Pick<Profile, 'sex' | 'pregnantOrBreastfeeding'>;
  topics: readonly HelpTopic[];
  babyPlan: BabyPlan | null;
  baby: Baby | null;
  babySigns: readonly BabySign[];
  /** Today's check-in. */
  answers: FeelGoodDay | null;
  /** Today's hot flashes and achy joints, while she follows them. */
  changeDay: ChangeDay | null;
  /** The days her periods started, newest first. */
  starts: readonly LocalDate[];
  workouts: readonly Pick<WorkoutRecord, 'date' | 'activity'>[];
  move: MoveData;
  today: LocalDate;
}

export interface MovesNow {
  stage: MoveStage;
  group: StageGroup;
  baby: Baby | null;
  her: Her;
  /** Still to answer: has her doctor or midwife said yes? */
  ask: boolean;
  /** She noted a headache or swelling today: a call comes before a workout. */
  call: boolean;
  aims: Aim[];
  /** What suits today. */
  aim: Aim;
  lengths: readonly number[];
  minutes: number;
  place: WorkoutPlace;
  today: LocalDate;
  /** She has moved today already. */
  done: boolean;
  /** Said on Today, or kept to the page: not in the first week after a birth, and not weeks past a due date. */
  onToday: boolean;
}

const FIRST_WEEK = 7;

/** Where she is, or null for everyone else. Her moves and her meals both go by it. */
export function stageNow(input: Pick<MovesInput, 'profile' | 'topics' | 'babyPlan' | 'baby' | 'starts' | 'today'> & { move: Pick<MoveData, 'easyOn'> }): MoveStage | null {
  // Once she has put a pregnancy away, nothing here brings it back.
  const ended = input.babyPlan?.kind === 'ended';
  const last = input.starts[0] ?? null;
  return moveStage({
    baby: input.baby,
    pregnantOrBreastfeeding: input.profile.pregnantOrBreastfeeding && !ended,
    change: followsChange(input.topics, input.profile),
    sincePeriod: last === null ? null : daysBetween(last, input.today),
    csection: input.move.easyOn.includes('csection'),
  });
}

/** Null for everyone whose workouts are the app's usual ones. */
export function movesNow(input: MovesInput): MovesNow | null {
  const { baby, move, today } = input;
  const stage = stageNow(input);
  if (!stage) return null;
  const group = stageGroup(stage);
  const asks = asksFirst(stage);
  const answer = move.cleared?.group === group ? move.cleared : null;
  const signs = todaySigns({ answers: input.answers, baby: input.babySigns, hot: isHotDay(input.changeDay), achy: input.changeDay?.signs.includes('achy') ?? false });
  const her: Her = { stage, easyOn: move.easyOn, gear: move.gear, signs, cleared: !asks || answer?.yes === true };
  const days = input.workouts.filter((w) => w.date <= today);
  const strength = days.filter((w) => w.activity === 'strength' && w.date < today).map((w) => daysBetween(w.date, today));
  const daysSinceBirth = baby?.kind === 'born' ? baby.days : null;
  const lengths = minutesFor(stage, daysSinceBirth);
  return {
    stage,
    group,
    baby,
    her,
    ask: asks && answer === null,
    call: group === 'expecting' && input.babySigns.some((s) => CALL_SIGNS.includes(s)),
    aims: aimsFor(her),
    aim: aimToday(her, { strengthDaysAgo: strength.length > 0 ? Math.min(...strength) : null, dayNumber: dayNumber(today) }),
    lengths,
    // A hard day starts short, whatever she picked last time.
    minutes: signs.length === 0 && move.minutes !== null && lengths.includes(move.minutes) ? move.minutes : minutesToday(lengths, signs),
    place: move.place,
    today,
    done: days.some((w) => w.date === today),
    onToday: !(daysSinceBirth !== null && daysSinceBirth < FIRST_WEEK) && !(baby?.kind === 'expecting' && baby.longPast),
  };
}

/** For screens beyond Today, which works it out from the data it already has. */
export function useMovesNow(): { waiting: boolean; moves: MovesNow | null } {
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
  if (!profile || profile.sex === 'male') return { waiting: false, moves: null };
  const today = toAppDay(nowMs, timeZone).date;
  const now = followedBaby(baby.plan, data.topics, profile, today);
  const { merged } = homeNow(profile, home.server, ops, timeZone, nowMs);
  return {
    waiting: homeWaiting || !data.loaded || !cycle.loaded || !changes.loaded || !baby.loaded || !move.loaded,
    moves: movesNow({
      profile,
      topics: data.topics,
      babyPlan: baby.plan,
      baby: now,
      babySigns: now ? babySaid(baby.days, today) : [],
      answers: data.days.find((d) => d.date === today) ?? null,
      changeDay: changes.days.find((d) => d.date === today) ?? null,
      starts: cycle.starts,
      workouts: [...merged.workouts.values()],
      move,
      today,
    }),
  };
}
