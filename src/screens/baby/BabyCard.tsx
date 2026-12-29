// Better help 3 on Today: her week, or the one question that starts it once she
// has chosen this help, with her meals, "Is it safe to eat?", her moves and her gentle week a tap away. Weeks after a due
// date with no word from her, the week isn't shown: only she knows how things are.

import { router } from 'expo-router';

import type { BabyNow } from '@core/baby.ts';

import { stageLine, stageTitle } from '@/baby/words.ts';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { openTopic } from '@/screens/feelGood/openTopic.ts';
import { TOPIC_ICON } from '@/screens/feelGood/parts.tsx';
import type { HerMealsNow } from '@/meal/mealsNow.ts';
import type { MovesNow } from '@/move/movesNow.ts';
import { WeekStrip } from '@/screens/gentleWeek/WeekStrip.tsx';
import { MovesRow } from '@/screens/moves/MovesRow.tsx';
import { MealsRow } from '@/screens/plates/MealsRow.tsx';

/** The way into the food check. */
export function SafeFoodRow({ testID }: { testID: string }) {
  return <LinkRow testID={testID} icon="restaurant-outline" title={copy.safeFood.title} line={copy.safeFood.rowLine} onPress={() => router.push('/safe-food')} />;
}

type Now = Exclude<BabyNow, { kind: 'ended' }>;

/** The food check is for a pregnancy and for breastfeeding. After a birth without it, nothing on it applies. */
export function foodCheckFits(now: BabyNow | null): boolean {
  return !now || now.kind === 'expecting' || (now.kind === 'born' && now.feeding);
}

export function BabyCard({ now, ask, meals, moves }: { now: Now | null; ask: boolean; /** Her plates for today. */ meals: HerMealsNow | null; /** Her workout for today, once she's ready for one. */ moves: MovesNow | null }) {
  const t = copy.baby;
  const week = now ? !(now.kind === 'expecting' && now.longPast) : ask;
  return (
    <LinkGroup testID="baby-card">
      {week ? <LinkRow testID="baby-week" icon={TOPIC_ICON.baby} title={now ? stageTitle(now) : t.askTitle} line={now ? stageLine(now) : t.askRow} onPress={() => openTopic('baby')} /> : null}
      {meals ? <MealsRow testID="baby-meals" hers={meals} /> : null}
      {foodCheckFits(now) ? <SafeFoodRow testID="baby-safe" /> : null}
      {moves ? <MovesRow testID="baby-moves" moves={moves} /> : null}
      {moves && meals ? <WeekStrip testID="baby-week-strip" week={meals.week} /> : null}
    </LinkGroup>
  );
}
