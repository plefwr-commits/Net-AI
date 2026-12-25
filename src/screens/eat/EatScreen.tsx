// "What should I eat?", behind the one gold button on Today. Four ways to ask it:
// now, tonight, this week and eating out. It opens on tonight's dinner while it's
// time for it, and on the answer for right now the rest of the day.
//
// For the people who have the dinner page (women, anyone who'd rather not say,
// anyone with the check-in on). Everyone else keeps "What fits next?" on Today.

import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import type { Speed, DinnerRecord } from '@core/dinner.ts';
import { tonightOf } from '@core/dinner.ts';
import { EAT_TABS, type EatTab, eatTab, firstTab, mealsHad } from '@core/eat.ts';

import { HoldingScreen } from '@/components/Holding.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { usePlan, usePlanLoaded } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { useDinner } from '@/dinner/dinner.ts';
import { useDinnerShows } from '@/dinner/useDinnerAsk.ts';
import { type FoodsToday, useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { TonightPage } from '@/screens/dinner/TonightPage.tsx';
import { EatingOutScreen } from '@/screens/eatingOut/EatingOutScreen.tsx';
import { goBack } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { PlanScreen } from '@/screens/plan/PlanScreen.tsx';

import { NowPage } from './NowPage.tsx';

const t = copy.eat;

export function EatScreen() {
  const foods = useFoodsNow();
  const { record, loaded } = useDinner();
  const shows = useDinnerShows(foods?.profile ?? null);
  if (!foods) return <Redirect href="/" />;
  if (foods.waiting || !loaded) return <HoldingScreen />;
  if (!shows) return <Redirect href="/home" />;
  return <WithPlan foods={foods} record={record} />;
}

function WithPlan({ foods, record }: { foods: FoodsToday; record: DinnerRecord }) {
  const plan = usePlan(foods.today);
  return usePlanLoaded() ? <Eat foods={foods} record={record} plan={plan} /> : <HoldingScreen />;
}

function Eat({ foods, record, plan }: { foods: FoodsToday; record: DinnerRecord; plan: ReturnType<typeof usePlan> }) {
  const params = useLocalSearchParams<{ when?: string; fresh?: string }>();
  const { today, minutes, meals, timeZone } = foods;
  const had = mealsHad(meals, today, timeZone);
  // Dinner is being taken care of on its own page: she's said who's at the table, and it isn't a night off.
  const tonight = record.table !== null && !tonightOf(record, today).off;
  const [tab, setTab] = useState<EatTab>(() => eatTab(params.when) ?? firstTab({ minutes, had, tonight }));
  // Only the dinner picked on Today turns up; coming back to the page, it's simply there.
  const [fresh, setFresh] = useState(params.fresh === '1');
  // Kept here, so a look at tonight and back doesn't lose the dish she had got to.
  const [shown, setShown] = useState<string | null>(null);
  const [speed, setSpeed] = useState<Speed>('any');
  const [firstLook, setFirstLook] = useState(true);

  function go(next: EatTab) {
    if (next === tab) return;
    playHaptic('select');
    setFresh(false);
    setFirstLook(false);
    setTab(next);
  }
  const head = (
    <>
      <ScreenHeader title={t.title} testID="eat-title" />
      <Segmented testID="eat-when" options={EAT_TABS.map((value) => ({ value, label: t.tabs[value] }))} value={tab} onChange={go} />
    </>
  );

  if (tab === 'week') return <PlanScreen head={head} onTonight={() => go('tonight')} />;
  if (tab === 'out') return <EatingOutScreen head={head} />;
  if (tab === 'tonight') return <TonightPage foods={foods} record={record} plan={plan} had={had.has('dinner')} fresh={fresh} firstLook={firstLook} head={head} back={goBack} />;
  return <NowPage foods={foods} plan={plan} had={had} tonight={tonight} head={head} back={goBack} shown={shown} onShown={setShown} speed={speed} onSpeed={setSpeed} firstLook={firstLook} />;
}
