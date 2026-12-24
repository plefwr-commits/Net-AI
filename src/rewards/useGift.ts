// Today's gift, worked out from what the phone already has: today's meals and
// workouts, the week's plants, the water glasses and tonight's dinner. Today and the Rewards page both use it, so they always agree.

import { useEffect, useEffectEvent } from 'react';

import { sleepNeed } from '@core/dayCheckin.ts';
import { type LocalDateTime, toAppDay, weekStart } from '@core/days.ts';
import { tonightOf } from '@core/dinner.ts';
import { ageOn } from '@core/eligibility.ts';
import { cardSet, type CardKey } from '@core/foodCards.ts';
import { canSwap, type GiftDay, type GiftRecord, giftView, type GiftView, settle, swapThing } from '@core/gift.ts';
import { waterTargetMl } from '@core/health.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import type { HomeState } from '@core/homeState.ts';
import { hardDay } from '@core/kindness.ts';
import { mealsOnDay } from '@core/meals.ts';
import { slotName } from '@core/mealSlots.ts';
import { gardenFor } from '@core/plants.ts';
import { recoveryDay } from '@core/recovery.ts';
import { dishOn } from '@core/weekPlan.ts';

import { useCheckins } from '@/checkin/dayCheckin.ts';
import { usePlan, usePlanLoaded } from '@/cook/weekPlan.ts';
import { useDinner } from '@/dinner/dinner.ts';
import { useDinnerShows } from '@/dinner/useDinnerAsk.ts';
import { isExpecting, useFeelGood } from '@/feelGood/feelGood.ts';
import { gardenMeals } from '@/garden/garden.ts';
import { useGlp1 } from '@/glp1/glp1.ts';
import { useHealth } from '@/health/health.ts';
import { glassesFor, loadWater, setGlasses, useWater, waterStore } from '@/health/water.ts';
import type { Profile } from '@/profile/profile.ts';
import { lastSleep } from '@/recovery/recoveryNow.ts';

import { saveGifts, useGifts } from './gifts.ts';

export interface GiftNow {
  view: GiftView | null;
  /** With today's thing picked; the opened gifts are the cards. */
  record: GiftRecord;
  /** The cards this person can find. */
  set: CardKey[];
  /** Null when there's nothing else to ask for today. */
  other: (() => void) | null;
  /** One more glass of water, for the day that asks for it. */
  drink: () => void;
  dinnerShows: boolean;
}

export function useGift({ profile, merged, state, now, timeZone, on }: {
  profile: Profile | null;
  merged: MergedHome;
  state: HomeState | null;
  now: LocalDateTime;
  timeZone: string;
  /** False until the real day has loaded, and while the first week hasn't brought gifts yet. */
  on: boolean;
}): GiftNow {
  const today = now.date;
  const { record, loaded } = useGifts();
  const glasses = useWater(today);
  useEffect(() => {
    if (waterStore.get().date !== today) void loadWater(today);
  }, [today]);
  const feelGood = useFeelGood();
  const { record: dinner, loaded: dinnerLoaded } = useDinner();
  const dinnerShows = useDinnerShows(profile);
  const plan = usePlan(today);
  const planLoaded = usePlanLoaded();
  const glp1 = useGlp1();
  const checkins = useCheckins();
  const health = useHealth();

  const day = ((): GiftDay | null => {
    if (!profile || !state) return null;
    const meals = mealsOnDay([...merged.meals.values()], today, timeZone);
    const garden = gardenFor(weekStart(today), today, gardenMeals([...merged.meals.values()], timeZone));
    const felt = feelGood.days.find((d) => d.date === today) ?? null;
    const hadDinner = meals.some((m) => slotName(toAppDay(m.loggedAt, timeZone).minutes) === 'dinner');
    const workouts = [...merged.workouts.values()];
    return {
      date: today,
      minutes: now.minutes,
      meals,
      workouts: workouts.filter((w) => w.date === today).length,
      proteinTargetG: state.targets.proteinG,
      timeZone,
      newPlants: garden.flowers.filter((f) => f.firstDate === today).length,
      glasses,
      dinnerSet: dinnerShows ? hadDinner || tonightOf(dinner, today).off || dishOn(plan, today, 'dinner') !== null : null,
      easyBody:
        profile.pregnantOrBreastfeeding ||
        recoveryDay({ today, sleep: lastSleep(checkins[today] ?? null, health.sleep, today), sleepNeed: sleepNeed(ageOn(profile.birthDate, today)), workouts }) !== null,
      smallAppetite: glp1.on,
      hardDay: hardDay(felt),
    };
  })();

  // Everything it looks at has been read, so a thing that's already done isn't asked for.
  const ready = on && loaded && feelGood.loaded && dinnerLoaded && planLoaded && day !== null;
  const settled = ready ? settle(record, day) : record;
  const changed = settled === record ? '' : JSON.stringify(settled);
  const keep = useEffectEvent(() => {
    if (changed) saveGifts(settled);
  });
  useEffect(() => {
    keep();
  }, [changed]);

  return {
    view: ready ? giftView(settled, day) : null,
    record: settled,
    set: profile ? cardSet({ diet: profile.diet, avoid: profile.avoid, practices: profile.practices, expecting: isExpecting(profile, feelGood.topics) }) : [],
    other: ready && canSwap(settled, day) ? () => saveGifts(swapThing(settled, day)) : null,
    drink: () => {
      if (!profile || !day) return;
      const minutes = [...merged.workouts.values()].filter((w) => w.date === today).reduce((n, w) => n + w.minutes, 0);
      void setGlasses(today, glasses + 1, glassesFor(waterTargetMl(profile.weightKg, minutes), profile.unitPreference === 'imperial'));
    },
    dinnerShows,
  };
}
