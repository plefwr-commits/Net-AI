// Stage 52: today's summary from the app's stores (Home's last snapshot plus
// what is still waiting to send), the same day the widget shows. Used to keep
// Siri and the watch current, and by the preview in Settings.

import { toAppDay } from '@core/days.ts';
import { waterTargetMl } from '@core/health.ts';
import { mergeLocal, type MergedHome } from '@core/homeSnapshot.ts';
import { mealsOnDay } from '@core/meals.ts';
import type { LocalDate } from '@core/types.ts';
import { findUsuals } from '@core/usuals.ts';

import { currentUserId } from '@/auth/session.ts';
import { calmStore } from '@/calm/calm.ts';
import { glassesFor, waterStore } from '@/health/water.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox } from '@/offline/index.ts';
import { type Profile, profileStore } from '@/profile/profile.ts';
import { widgetDay } from '@/widget/widgetDay.ts';

import { appliedWatchIds } from './handled.ts';
import { SIRI_USUALS, type TodaySummary, todaySummary } from './todaySummary.ts';

/** Today's glasses of water to aim for (the Health card's number). */
export function waterTargetToday(profile: Pick<Profile, 'weightKg' | 'unitPreference'>, merged: Pick<MergedHome, 'workouts'>, today: LocalDate): number {
  const workoutMinutes = [...merged.workouts.values()].filter((w) => w.date === today).reduce((n, w) => n + w.minutes, 0);
  return glassesFor(waterTargetMl(profile.weightKg, workoutMinutes), profile.unitPreference === 'imperial');
}

/** Whether numbers are off for whoever is signed in (false until their setting has loaded). */
export function numbersOffNow(): boolean {
  const calm = calmStore.get();
  return calm.userId !== null && calm.userId === currentUserId() && calm.numbersOff;
}

/** Today for Siri and the watch; null until the profile and Home's data are in. */
export function currentSummary(nowMs: number = Date.now(), timeZone: string = deviceTimeZone()): TodaySummary | null {
  const profile = profileStore.get();
  const server = homeDataStore.get().server;
  const day = widgetDay(nowMs, timeZone);
  if (!profile || !server || !day) return null;
  const merged = mergeLocal(server, getOutbox()?.ops() ?? [], timeZone);
  const today = toAppDay(nowMs, timeZone).date;
  const water = waterStore.get();
  return todaySummary({
    day,
    numbersOff: numbersOffNow(),
    mealsToday: mealsOnDay([...merged.meals.values()], today, timeZone),
    water: { glasses: water.date === today ? water.glasses : 0, target: waterTargetToday(profile, merged, today) },
    usuals: findUsuals([...merged.meals.values()], nowMs, timeZone, SIRI_USUALS),
    applied: appliedWatchIds(),
  });
}
