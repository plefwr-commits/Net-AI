// Her stage: a day of four plates for a pregnancy, the first year with a baby,
// or perimenopause and after. The day is ready when she arrives, put together on
// the phone from where she is, how today feels and what she can't face, and every
// plate says why it's there. She can ask for another idea for any of them, look at
// tomorrow, put it all on the shopping list, or have the AI make something new,
// which the phone checks before she sees it.
//
// The bars show what the plates bring of the three things her stage asks more of.
// They are a start, never a limit: nothing here counts calories or says stop.

import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { CALL_SIGNS } from '@core/baby.ts';
import { dinnerNamed, platesFor, thingsFor } from '@core/dinner.ts';
import type { LocalDate } from '@core/types.ts';

import { stageTitle } from '@/baby/words.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { cookRecipe } from '@/cook/cookRecipe.ts';
import { addToShoppingList } from '@/cook/shoppingList.ts';
import { cookPlanned } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { cookTonight, toBuy, useDinner } from '@/dinner/dinner.ts';
import { type FoodsToday, useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { holdPlates, pickPlates } from '@/meal/herMeals.ts';
import type { HerMealsNow, MyPlate, PlatesOn, When } from '@/meal/mealsNow.ts';
import { useMovesNow } from '@/move/movesNow.ts';
import { foodCheckFits, SafeFoodRow } from '@/screens/baby/BabyCard.tsx';
import { CallLine } from '@/screens/baby/CallLine.tsx';
import { goBack } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { MovesRow } from '@/screens/moves/MovesRow.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';

import { BringsCard } from './BringsCard.tsx';
import { DayPlates } from './DayPlates.tsx';
import { LeaveOutRow } from './LeaveOutRow.tsx';
import { NewDishes } from './NewDishes.tsx';

export function MealsScreen() {
  const foods = useFoodsNow();
  if (!foods) return <Redirect href="/" />;
  if (foods.waiting) return <HoldingScreen />;
  // Everyone else has "Foods for today".
  return foods.now.hers ? <HerPlates foods={foods} hers={foods.now.hers} /> : <Redirect href="/foods-today" />;
}

/** Where she is, then what these plates are for. */
function lineFor(hers: HerMealsNow, foods: FoodsToday): string {
  const at = foods.baby.now;
  const said = at && !(at.kind === 'expecting' && at.longPast) ? stageTitle(at) : null;
  const line = copy.plates.lines[hers.stage];
  return said ? `${said}. ${line}` : line;
}

const keysOf = (plates: readonly MyPlate[]) => Object.fromEntries(plates.filter((p) => !p.planned).map((p) => [p.meal, p.recipe.key]));

function HerPlates({ foods, hers }: { foods: FoodsToday; hers: HerMealsNow }) {
  const t = copy.plates;
  const { today, prefs, baby } = foods;
  const { moves } = useMovesNow();
  const [when, setWhen] = useState<When>('today');
  const on = when === 'today' ? hers.today : hers.tomorrow();
  const expecting = hers.group === 'expecting';

  // The day stays the way she sees it, until how she feels or what she leaves out changes.
  const { date, heldFor, held, plates } = on;
  const keys = JSON.stringify(keysOf(plates));
  useEffect(() => {
    if (!held) void holdPlates(date, JSON.parse(keys) as Record<string, string>, heldFor);
  }, [held, date, keys, heldFor]);

  function cook({ planned, meal, recipe }: MyPlate) {
    if (!planned) cookRecipe(recipe);
    else if (meal === 'dinner') cookTonight(today, planned);
    else cookPlanned(today, planned);
  }
  const { shop, added } = useShop(on, today);
  const toMake = plates.some((p) => !p.had);
  const leaveOut = <LeaveOutRow stage={hers.stage} prefs={prefs} />;

  return (
    <Screen
      back={goBack}
      leaveID="plates-back"
      footer={
        plates.length === 0 ? null : when === 'tomorrow' ? (
          // Tomorrow is for having it all in the house.
          <PrimaryButton
            testID="plates-tomorrow-shop"
            label={added === null ? t.shop : copy.shopping.openList}
            leading={<Icon name="cart" tint={color.onPrimary} />}
            onPress={() => (added === null ? void shop() : router.push('/shopping'))}
          />
        ) : on.next ? (
          <PrimaryButton testID="plates-make" label={t.make[on.next.meal]} leading={<Icon name="flame" tint={color.onPrimary} />} onPress={() => on.next && cook(on.next)} />
        ) : (
          <PrimaryButton
            testID="plates-tomorrow"
            label={t.seeTomorrow}
            onPress={() => {
              playHaptic('select');
              setWhen('tomorrow');
            }}
          />
        )
      }
    >
      <ScreenHeader title={t.title} line={lineFor(hers, foods)} testID="plates-title" />
      {baby.signs.some((s) => CALL_SIGNS.includes(s)) ? <CallLine /> : null}
      <Segmented
        testID="plates-when"
        options={(['today', 'tomorrow'] as const).map((value) => ({ value, label: t.when[value] }))}
        value={when}
        onChange={(next) => {
          playHaptic('select');
          setWhen(next);
        }}
      />
      {/* While she's pregnant, what she can't face decides the day, so it comes before the plates. */}
      {expecting ? leaveOut : null}
      <DayPlates on={on} data={foods.herMeals} onCook={cook} />
      {plates.length > 0 ? (
        <>
          {added !== null ? (
            <View style={styles.shopped}>
              <AppText variant="small" weight="semibold" tone="accent" align="center" accessibilityLiveRegion="polite" testID="plates-shopped">
                {t.shopped(added)}
              </AppText>
              {when === 'today' ? <TextLink testID="plates-list" label={copy.shopping.openList} onPress={() => router.push('/shopping')} /> : null}
            </View>
          ) : when === 'today' && toMake ? (
            <SecondaryButton testID="plates-shop" label={t.shop} leading={<Icon name="cart-outline" tint={color.accent} />} onPress={() => void shop()} />
          ) : null}
          <BringsCard on={on} group={hers.group} />
        </>
      ) : null}
      {expecting ? null : leaveOut}
      <NewDishes foods={foods} hers={hers} />
      <LinkGroup testID="plates-more">
        {moves && moves.onToday ? <MovesRow testID="plates-moves" moves={moves} /> : null}
        {hers.group !== 'change' && foodCheckFits(baby.now) ? <SafeFoodRow testID="plates-safe" /> : null}
      </LinkGroup>
      <AppText variant="small" tone="secondary">
        {t.notAdvice}
      </AppText>
    </Screen>
  );
}

/** Everything still to make, onto the list. The food is on its way, so these stay the plates for that day. */
function useShop(on: PlatesOn, today: LocalDate): { shop: () => Promise<void>; added: number | null } {
  const { record } = useDinner();
  const [done, setDone] = useState<{ date: LocalDate; keys: string; n: number } | null>(null);
  const toMake = on.plates.filter((p) => !p.had);
  const keys = toMake.map((p) => p.recipe.key).join(' ');

  /** Dinner is for everyone at the table, once she has said who that is. */
  function linesFor({ planned, meal, recipe }: MyPlate): readonly string[] {
    if (planned) return toBuy(planned, record) ?? planned.recipe.ingredients;
    const forTable = meal === 'dinner' && record.table ? dinnerNamed(recipe.name) : null;
    return forTable && record.table ? thingsFor(forTable, platesFor(record.table)).map((thing) => thing.line) : recipe.ingredients;
  }
  async function shop() {
    playHaptic('stepDone');
    let n = 0;
    for (const p of toMake) n += await addToShoppingList(linesFor(p), p.recipe.name, 'plan');
    await pickPlates(on.date, keysOf(toMake));
    setDone({ date: on.date, keys, n });
  }
  // Another dish on the page is another thing to buy.
  return { shop, added: done && done.date === on.date && done.keys === keys ? done.n : null };
}

const styles = sheet(() => ({
  shopped: { gap: spacing.xs },
}));
