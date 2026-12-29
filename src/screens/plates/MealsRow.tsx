// The way to her day of plates, with what it leans on: on Today, on the pages of
// help and wherever she asks what to eat. It never names a dish, because the
// screens it's on show one already.

import { router } from 'expo-router';

import { stageNutrients } from '@core/stageMeals.ts';

import { LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import type { HerMealsNow } from '@/meal/mealsNow.ts';

export function MealsRow({ hers, testID }: { hers: HerMealsNow; testID: string }) {
  const t = copy.plates;
  const [first, second] = stageNutrients(hers.stage, hers.feeding);
  const line = hers.today.next ? t.rowLine(t.inLine[first], t.inLine[second]) : t.rowDone;
  return <LinkRow testID={testID} icon="basket-outline" title={t.rowTitle} line={line} onPress={() => router.push('/meals-for-you')} />;
}
