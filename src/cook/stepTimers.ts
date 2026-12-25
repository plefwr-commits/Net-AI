// Chef mode's timers, one for each step that names a time. They run by the clock,
// so they stay right after a pause in the app, and they keep running when the cook
// moves on to the next step.

import { useEffect, useEffectEvent, useState } from 'react';

import { stepTimerSeconds } from '@core/chef.ts';

import { type CookTimer } from '@/cook/cookAlong.ts';
import { cancelTimerAlert, scheduleTimerAlert } from '@/cook/timerAlert.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { duration } from '@/theme/tokens.ts';

export type StepTimerState =
  | { status: 'running'; seconds: number; remaining: number; endsAt: number }
  | { status: 'paused' | 'done'; seconds: number; remaining: number; endsAt: null };

export interface StepTimers {
  /** The timers that have been started, by step. */
  timers: Readonly<Record<number, StepTimerState>>;
  start: (step: number) => void;
  pause: (step: number) => void;
  addMinute: (step: number) => void;
  reset: (step: number) => void;
  /** All of them, for good: the dish is on the plate. */
  stopAll: () => void;
  /** A running timer looks at the clock (TimerWatch). */
  tick: (step: number) => void;
}

const MINUTE = 60;

export function useStepTimers(steps: readonly string[], onDone: () => void): StepTimers {
  const [timers, setTimers] = useState<Readonly<Record<number, StepTimerState>>>({});
  const run = (step: number, remaining: number, seconds: number) => {
    playHaptic('tick');
    setTimers((all) => ({ ...all, [step]: { status: 'running', seconds, remaining, endsAt: Date.now() + remaining * 1000 } }));
  };
  return {
    timers,
    start: (step) => {
      const now = timers[step];
      const seconds = now?.seconds ?? stepTimerSeconds(steps[step]);
      if (seconds !== null) run(step, now?.status === 'paused' ? now.remaining : seconds, seconds);
    },
    pause: (step) => {
      const now = timers[step];
      if (now?.status !== 'running') return;
      playHaptic('tick');
      setTimers((all) => ({ ...all, [step]: { status: 'paused', seconds: now.seconds, remaining: now.remaining, endsAt: null } }));
    },
    addMinute: (step) => {
      const now = timers[step];
      const seconds = now?.seconds ?? stepTimerSeconds(steps[step]);
      if (seconds === null) return;
      if (now?.status === 'running') {
        playHaptic('tick');
        setTimers((all) => ({ ...all, [step]: { ...now, remaining: now.remaining + MINUTE, endsAt: now.endsAt + MINUTE * 1000 } }));
      } else run(step, (now?.remaining ?? seconds) + MINUTE, seconds);
    },
    reset: (step) => setTimers((all) => Object.fromEntries(Object.entries(all).filter(([key]) => Number(key) !== step))),
    stopAll: () => setTimers({}),
    tick: (step) => {
      const now = timers[step];
      if (now?.status !== 'running') return;
      const remaining = Math.max(0, Math.ceil((now.endsAt - Date.now()) / 1000));
      if (remaining === 0) {
        setTimers((all) => ({ ...all, [step]: { status: 'done', seconds: now.seconds, remaining: 0, endsAt: null } }));
        onDone();
      } else if (remaining !== now.remaining) setTimers((all) => ({ ...all, [step]: { ...now, remaining } }));
    },
  };
}

/** What the Lock Screen shows of a timer: it counts down there by itself, so the seconds aren't in it. */
export function forLockScreen(timer: StepTimerState | undefined): CookTimer | null {
  if (!timer) return null;
  if (timer.status === 'running') return { status: 'running', seconds: timer.seconds, endsAt: timer.endsAt };
  if (timer.status === 'paused') return { status: 'paused', seconds: timer.seconds, remaining: timer.remaining };
  return { status: 'done', seconds: timer.seconds };
}

/**
 * Keeps one running timer going, whatever step is showing. An alert waits for its
 * end in case the phone is locked or the app is in the background; pausing it,
 * resetting it, changing it or leaving cancels that.
 */
export function TimerWatch({ endsAt, text, onTick }: { endsAt: number; text: string; onTick: () => void }) {
  useEffect(() => {
    const pending = scheduleTimerAlert((endsAt - Date.now()) / 1000, text);
    return () => cancelTimerAlert(pending);
  }, [endsAt, text]);
  const look = useEffectEvent(onTick);
  useEffect(() => {
    const id = setInterval(() => look(), duration.chefTimerTick);
    return () => clearInterval(id);
  }, [endsAt]);
  return null;
}
