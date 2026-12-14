// Stage 37: the widget's props from what the app already has (Home's last
// snapshot plus the meals still waiting to send, and the coach's path), so
// keeping it current costs no request. Used by the widget sync and by the
// preview in Settings.

import { PATH_DAY_START, proteinPath } from '@core/coachMoves.ts';
import { baseReroll } from '@core/coachNudges.ts';
import { toAppDay } from '@core/days.ts';
import type { LocalOp, ServerSnapshot } from '@core/homeSnapshot.ts';
import type { ProteinKey } from '@core/taste.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { currentUserId } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { bootStore } from '@/boot/boot.ts';
import { type CoachState, coachStore } from '@/coach/coachChat.ts';
import { coachPrefs, fixedStops, stopDish } from '@/coach/nextStop.ts';
import { planStore } from '@/cook/weekPlan.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { currentTasteLikes } from '@/learn/taste.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox } from '@/offline/index.ts';
import { type Profile, profileStore } from '@/profile/profile.ts';

import { type WidgetDay, widgetFaces } from './widgetFaces.ts';
import { type WidgetProps, widgetSignedIn, widgetStart } from './widgetShape.ts';

export interface WidgetInputs {
  profile: Profile;
  server: ServerSnapshot;
  ops: readonly LocalOp[];
  userId: string | null;
  coach: Pick<CoachState, 'userId' | 'date' | 'pathReroll'>;
  plan: { userId: string | null; dishes: readonly PlannedDish[] };
  /** What the app has learned they like (empty when learning is off). */
  likes: readonly ProteinKey[];
  nowMs: number;
  timeZone: string;
}

/** Today as the widget needs it, from the app's data. */
export function widgetDayFrom(input: WidgetInputs): WidgetDay {
  const { profile, server, ops, userId, coach, plan, nowMs, timeZone } = input;
  const today = toAppDay(nowMs, timeZone).date;
  const { merged, state } = homeNow(profile, server, ops, timeZone, nowMs);
  const dishes = plan.userId === userId ? plan.dishes : [];
  const prefs = coachPrefs(profile, input.likes);
  const reroll = coach.userId === userId && coach.date === today ? coach.pathReroll : baseReroll(today);
  const fixed = fixedStops(dishes, today);
  const mealMinutes = [...merged.meals.values()]
    .map((m) => toAppDay(m.loggedAt, timeZone))
    .filter((m) => m.date === today)
    .map((m) => m.minutes);
  const proteinG = Math.round(state.today.proteinG);
  const targetG = Math.round(state.targets.proteinG);
  return {
    nowMs,
    timeZone,
    proteinG,
    targetG,
    loggedDates: merged.days.filter((d) => d.mealCount > 0).map((d) => d.date),
    nextAt: (minutes) => {
      const path = proteinPath({ appMinutes: Math.max(minutes, PATH_DAY_START), mealMinutes, proteinG, targetG, prefs, reroll, fixed });
      const stop = path.stops[0];
      const dish = stop ? stopDish(stop, dishes) : null;
      return stop && dish ? { name: dish.name, proteinG: stop.proteinG } : null;
    },
  };
}

/** Today from the stores; null until the profile and Home's data are in. */
export function widgetDay(nowMs: number = Date.now(), timeZone: string = deviceTimeZone()): WidgetDay | null {
  const profile = profileStore.get();
  const server = homeDataStore.get().server;
  if (!profile || !server) return null;
  return widgetDayFrom({
    profile,
    server,
    ops: getOutbox()?.ops() ?? [],
    userId: currentUserId(),
    coach: coachStore.get(),
    plan: planStore.get(),
    likes: currentTasteLikes(),
    nowMs,
    timeZone,
  });
}

/** What the widget should show now: the day, the welcome face when signed out, or null while loading. */
export function currentWidgetProps(nowMs: number = Date.now()): WidgetProps | null {
  const boot = bootStore.get();
  if (boot.ready && !boot.hasProfile) return widgetStart(copy.widget);
  const day = widgetDay(nowMs);
  return day ? widgetSignedIn(widgetFaces(day), copy.widget) : null;
}
