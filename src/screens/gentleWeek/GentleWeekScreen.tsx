// Her stage: a gentle week that puts her moves and her plates together. Seven
// days on one thread: strong days with more protein on the plate, softer ones
// between them, and real days of rest with food that's quick to make. A tap
// opens a day right there, with its plates and why it looks that way, and any
// day can turn into rest, or back, with the rest of the week moving along.
//
// Today and tomorrow are the very same moves and plates as on their own pages.
// The rest is how the week looks from here: it's worked out again every day from
// what she really did, so nothing is ever owed.

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CALL_SIGNS } from '@core/baby.ts';
import type { LocalDate } from '@core/types.ts';

import { stageTitle } from '@/baby/words.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { copy } from '@/copy/en-US.ts';
import { type FoodsToday, useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { HerMealsNow } from '@/meal/mealsNow.ts';
import { CallLine } from '@/screens/baby/CallLine.tsx';
import { goBack } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';

import { useWeekShop } from './useWeekShop.ts';
import { WeekDay } from './WeekDay.tsx';

export function GentleWeekScreen() {
  const foods = useFoodsNow();
  if (!foods) return <Redirect href="/" />;
  if (foods.waiting) return <HoldingScreen />;
  const { hers } = foods.now;
  return hers && hers.week.length > 0 ? <Week foods={foods} hers={hers} /> : <Redirect href="/home" />;
}

/** Where she is, then what kind of week it is. */
function lineFor(hers: HerMealsNow, foods: FoodsToday): string {
  const at = foods.baby.now;
  const said = at && !(at.kind === 'expecting' && at.longPast) ? stageTitle(at) : null;
  // A day of rest she moved on after all was a soft one.
  const rest = hers.week.filter((d) => d.rest && !d.done).length;
  const strong = hers.week.filter((d) => !d.rest && d.aim === 'strong').length;
  const line = copy.gentleWeek.summary(strong, hers.week.length - rest - strong, rest);
  return said ? `${said}. ${line}` : line;
}

function Week({ foods, hers }: { foods: FoodsToday; hers: HerMealsNow }) {
  const t = copy.gentleWeek;
  const { today, baby, herMeals } = foods;
  const [open, setOpen] = useState<LocalDate | null>(null);
  const days = hers.week.map((day) => ({ day, on: hers.on(day.date) }));
  const { first, later, shop, added, ahead } = useWeekShop(
    days.map((d) => d.on),
    herMeals,
  );
  const strong = hers.week.some((d) => !d.rest && d.aim === 'strong');

  return (
    <Screen
      back={goBack}
      leaveID="gentle-back"
      footer={
        days.every((d) => d.on.plates.length === 0) ? null : (
          <PrimaryButton
            testID={first.length > 0 ? 'gentle-shop' : 'gentle-list'}
            label={first.length > 0 ? t.shop : copy.dinner.openList}
            leading={<Icon name="cart" tint={color.onPrimary} />}
            onPress={() => (first.length > 0 ? void shop(first) : router.push('/shopping'))}
          />
        )
      }
    >
      <ScreenHeader title={t.title} line={lineFor(hers, foods)} testID="gentle-title" />
      {baby.signs.some((s) => CALL_SIGNS.includes(s)) ? <CallLine /> : null}
      {/* On a day that's worth a call, that comes first and by itself. */}
      {hers.week[0]?.ask && hers.week[0].onToday && !hers.week[0].call ? (
        <LinkRow testID="gentle-ask" icon="heart-outline" title={copy.move.askTitle} line={copy.move.askLine} onPress={() => router.push('/workout-ideas')} />
      ) : null}

      <View testID="gentle-days">
        {days.map(({ day, on }, i) => (
          <WeekDay
            key={day.date}
            day={day}
            on={on}
            data={herMeals}
            today={today}
            index={i}
            last={i === days.length - 1}
            strongWeek={strong}
            open={open === day.date}
            onToggle={() => {
              playHaptic('select');
              setOpen(open === day.date ? null : day.date);
            }}
          />
        ))}
      </View>

      {added !== null || (first.length === 0 && later.length > 0) ? (
        <View style={styles.shopped}>
          {added !== null ? (
            <AppText variant="small" weight="semibold" tone="accent" align="center" accessibilityLiveRegion="polite" testID="gentle-shopped">
              {copy.plates.shopped(added)}
            </AppText>
          ) : null}
          {ahead ? (
            <AppText variant="small" tone="secondary" align="center" testID="gentle-freeze">
              {t.freeze}
            </AppText>
          ) : null}
          {first.length === 0 && later.length > 0 ? <TextLink testID="gentle-shop-rest" label={t.shopRest} onPress={() => void shop(later)} /> : null}
        </View>
      ) : null}

      <View style={styles.notes}>
        <AppText variant="small" testID="gentle-owed">
          {t.owed}
        </AppText>
        <AppText variant="small" tone="secondary">
          {t.notAdvice}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  shopped: { gap: spacing.xs },
  notes: { gap: spacing.xs },
}));
