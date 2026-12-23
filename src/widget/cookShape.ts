// Stage 40: what the Lock Screen is sent while Chef mode cooks. Its layouts
// (cookLayout.tsx on iPhone, cookLayout.android.tsx on Android) run on their
// own in the phone's widget host, where they can't import anything, so every
// word, color and size comes in as props. A running timer is sent as its start
// and end: the iPhone counts it down by itself and says "Time's up!" when it
// ends, even with the app asleep.

import { formatTimer } from '@core/chef.ts';
import { toLocal } from '@core/days.ts';

import type { CookAlongState } from '@/cook/cookAlong.ts';
import { copy, formatClock } from '@/copy/en-US.ts';
import { colorMap } from '@/theme/perLook.ts';
import { color, fontSize, opacity, palette, radius, readable, size, spacing, withOpacity } from '@/theme/tokens.ts';

/** The Live Activity's and the notification's name (they only need to match the app's own calls). */
export const COOK_ALONG_NAME = 'NetCook';
/** One at a time: posting again replaces it. */
export const COOK_ALONG_NOTIFICATION_ID = 'net-ai-cook-along';
/** A tap opens Chef mode again (the app's scheme is netai). */
export const COOK_ALONG_LINK = 'netai://cook';

const DISH_MAX = 40;
const STEP_MAX = 140;

/**
 * cook: a step with no timer going. running: a countdown. paused: a paused
 * countdown. timeUp: the countdown ended. plated: every step done.
 */
export type CookPhase = 'cook' | 'running' | 'paused' | 'timeUp' | 'plated';

export const cookLook = colorMap(() => ({
  background: palette.marble,
  /** Words on the marble Lock Screen card: ink, and the deep golds. */
  text: color.text,
  muted: color.textQuiet,
  protein: readable(color.protein),
  gold: readable(color.gold),
  /** The Dynamic Island is always black, so its words are white and bright gold. */
  islandText: color.bright,
  islandMuted: withOpacity(palette.white, opacity.glass),
  islandProtein: color.protein,
  islandGold: color.gold,
  /** The round icon: a gold fill with a dark symbol, on either. */
  iconFill: color.protein,
  iconFillHot: color.gold,
  onIcon: color.onPrimary,
  /** The step bar, amber to gold, on its track. */
  bar: [palette.amber, palette.goldBright],
  track: color.ringTrack,
  /** Android's accent (it takes #RRGGBB only). */
  accentHex: palette.amberDeep,
  icon: size.cookIcon,
  timerCompact: size.cookTimerCompact,
  timerWide: size.cookTimerWide,
  stepLines: size.cookStepLines,
  stepLinesAndroid: size.cookStepLinesAndroid,
  shrink: size.widgetTextShrink,
  gapXs: spacing.xxs,
  gap: spacing.xs,
  gapMd: spacing.sm,
  pad: spacing.md,
  corner: radius.lg,
  fontCaption: fontSize.caption,
  fontSmall: fontSize.small,
  fontBody: fontSize.body,
  fontMid: fontSize.bodyLarge,
  fontTitle: fontSize.title,
  fontTimer: fontSize.headline,
} as const));

export type CookLook = typeof cookLook;

export interface CookProps {
  phase: CookPhase;
  dish: string;
  /** "Step 3 of 6", or "Last step!". */
  stepOf: string;
  /** The Dynamic Island's "3/6". */
  stepShort: string;
  /** The step, cut short at a word if it's long. */
  step: string;
  /** How far through the steps, 0 to 1 (the step being cooked counts). */
  fill: number;
  /** "+42g protein" and "+42g". */
  protein: string;
  proteinShort: string;
  /** A running timer counts down from timerFrom to timerTo (ms); both 0 otherwise. */
  timerFrom: number;
  timerTo: number;
  /** A paused timer's time ("7:42"); '' otherwise. */
  timerShown: string;
  /** Over the countdown: Timer, Paused, Time's up! or Plated! ('' on a step with no timer). */
  badge: string;
  /** Android can't tick, so it gets a line: "Timer done at 6:42pm", "Timer paused at 7:42" or "Time's up! Check it." */
  timerLine: string;
  /** Once plated: "Log it for +42g protein". */
  platedLine: string;
  words: { title: string; timeUp: string; timeUpLine: string; plated: string };
  look: CookLook;
  link: string;
}

/** Cuts a long line at a word, with "...". */
export function clipLine(text: string, max: number): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 3);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, '')}...`;
}

export function cookPhase(state: CookAlongState, nowMs: number): CookPhase {
  const t = state.timer;
  if (state.plated) return 'plated';
  if (t?.status === 'running') return t.endsAt <= nowMs ? 'timeUp' : 'running';
  if (t?.status === 'paused') return 'paused';
  if (t?.status === 'done') return 'timeUp';
  return 'cook';
}

export function cookProps(state: CookAlongState, nowMs: number, timeZone: string): CookProps {
  const c = copy.cookAlong;
  const total = Math.max(1, Math.round(state.total));
  const n = Math.min(Math.max(1, Math.round(state.step) + 1), total);
  const phase = cookPhase(state, nowMs);
  const t = state.timer;
  const endsAt = t?.status === 'running' ? t.endsAt : 0;
  const paused = t?.status === 'paused' ? formatTimer(t.remaining) : '';
  const badges: Record<CookPhase, string> = { cook: '', running: c.timer, paused: c.paused, timeUp: c.timeUp, plated: c.plated };
  const lines: Record<CookPhase, string> = {
    cook: '',
    running: endsAt > 0 ? c.doneAt(formatClock(toLocal(endsAt, timeZone).minutes)) : '',
    paused: paused ? c.pausedAt(paused) : '',
    timeUp: c.timeUpLine,
    plated: '',
  };
  return {
    phase,
    dish: clipLine(state.dish, DISH_MAX),
    stepOf: n === total && total > 1 && !state.plated ? c.lastStep : c.stepOf(n, total),
    stepShort: c.stepShort(n, total),
    step: clipLine(state.stepText, STEP_MAX),
    fill: state.plated ? 1 : n / total,
    protein: c.protein(state.proteinG),
    proteinShort: c.proteinShort(state.proteinG),
    timerFrom: phase === 'running' ? nowMs : 0,
    timerTo: phase === 'running' ? endsAt : 0,
    timerShown: phase === 'paused' ? paused : '',
    badge: badges[phase],
    timerLine: lines[phase],
    platedLine: state.plated ? c.platedLine(state.proteinG) : '',
    words: { title: c.title, timeUp: c.timeUp, timeUpLine: c.timeUpLine, plated: c.plated },
    look: { ...cookLook },
    link: COOK_ALONG_LINK,
  };
}

/** When the Lock Screen's content goes out of date by itself: a running timer's end (it then says Time's up). */
export function cookStaleAt(props: CookProps): Date | undefined {
  return props.phase === 'running' && props.timerTo > 0 ? new Date(props.timerTo) : undefined;
}
