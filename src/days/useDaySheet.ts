// The day sheet for a screen that opens one (Today's week orbs, Progress's
// 4-week grid). After a meal is added to an earlier day (Stage 8), the screen
// the user returns to opens that day again with the meal marked, and plays the
// log haptic and sound once. Only a focused screen does, so a tab underneath
// stays quiet.

import { router } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';

import type { LocalDate } from '@core/types.ts';

import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { earlierLogStore } from '@/meals/mealActions.ts';
import { useStore } from '@/state/store.ts';

const reacted = new Set<string>();

export interface DaySheetState {
  /** The day whose sheet is showing, if any. */
  shownDay: LocalDate | null;
  /** The meal just added to the shown day, marked "Just added". */
  addedMealId: string | null;
  open(day: LocalDate): void;
  close(): void;
  /** Leaves the sheet for Log food, adding to that day. */
  addTo(day: LocalDate): void;
}

export function useDaySheet(focused: boolean): DaySheetState {
  const [openDay, setOpenDay] = useState<LocalDate | null>(null);
  const earlierLog = useStore(earlierLogStore);
  const landed = focused ? earlierLog : null;
  const shownDay = openDay ?? landed?.day ?? null;

  const react = useEffectEvent((mealId: string) => {
    if (reacted.has(mealId)) return;
    reacted.add(mealId);
    playHaptic('log');
    playSound('log');
  });
  const landedId = landed?.mealId;
  useEffect(() => {
    if (landedId) react(landedId);
  }, [landedId]);

  return {
    shownDay,
    addedMealId: landed && landed.day === shownDay ? landed.mealId : null,
    open: setOpenDay,
    close: () => {
      setOpenDay(null);
      earlierLogStore.set(null);
    },
    addTo: (day) => {
      setOpenDay(null);
      earlierLogStore.set(null);
      router.push({ pathname: '/log', params: { day } });
    },
  };
}
