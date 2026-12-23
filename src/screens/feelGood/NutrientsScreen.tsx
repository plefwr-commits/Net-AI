// Women part 1: iron, calcium and fiber. For each: whether today has had it, the
// last seven days, the foods it came from, easy ones to add (straight onto the
// shopping list), and the official daily amount. Days are counted, never
// milligrams: most food doesn't say how much iron or calcium it has. Today is
// free; the seven days are part of Plus once Plus can be bought.

import { Redirect, router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { contentLanguage } from '@core/contentLanguage.ts';
import { dayNumber, isoWeekday } from '@core/days.ts';
import { ageOn } from '@core/eligibility.ts';
import type { DishTag } from '@core/feelGood.ts';
import { giftedUntil } from '@core/invites.ts';
import { calciumAmount, type DailyAmount, ironAmount, mineralFoodsToAdd, type NutrientFood } from '@core/nutrients.ts';
import { easyAddsFor, plantByKey, plantsAvoided } from '@core/plants.ts';
import type { LocalDate } from '@core/types.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { addToShoppingList, useShoppingList } from '@/cook/shoppingList.ts';
import { copy, formatNumber } from '@/copy/en-US.ts';
import { useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { inviteStore } from '@/invites/invites.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { usePlus } from '@/plus/plus.ts';
import { useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { goBack } from './FoodsTodayScreen.tsx';

const ICON: Record<DishTag, IconName> = { iron: 'water-outline', calcium: 'body-outline', fiber: 'leaf-outline' };
/** Ideas shown for each. */
const ADDS = 3;

/** A food's name in the language on screen. */
export function nutrientFoodName(food: NutrientFood): string {
  return contentLanguage() === 'es' ? food.es : food.en;
}

function amountText(amount: DailyAmount): string {
  return amount.min === amount.max ? copy.feelGood.mg(formatNumber(amount.min)) : copy.feelGood.mgRange(formatNumber(amount.min), formatNumber(amount.max));
}

function WeekDots({ days, today }: { days: readonly { date: LocalDate; had: boolean }[]; today: LocalDate }) {
  return (
    <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {days.map(({ date, had }) => (
        <View key={date} style={styles.dotCell}>
          <View style={[styles.dot, had ? styles.dotOn : null]}>{had ? <Icon name="checkmark" tint={color.onPrimary} small /> : null}</View>
          <AppText variant="caption" weight="semibold" tone={date === today ? 'accent' : 'secondary'}>
            {copy.weekdays[isoWeekday(date) - 1].slice(0, 1)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** Foods to add, each a tap away from the shopping list. */
function Adds({ kind, foods }: { kind: DishTag; foods: readonly string[] }) {
  const shopping = useShoppingList();
  const listed = new Set(shopping.map((i) => i.text.toLowerCase()));
  return (
    <View style={styles.adds}>
      <AppText variant="small" weight="semibold" tone="secondary">
        {copy.feelGood.addTitle}
      </AppText>
      <View style={styles.chips}>
        {foods.map((name, i) => {
          const on = listed.has(name.toLowerCase());
          return (
            <Pressable
              key={name}
              testID={`nutrient-${kind}-add-${i}`}
              accessibilityRole="button"
              accessibilityLabel={on ? `${name}. ${copy.garden.onList}` : `${copy.garden.addToList}: ${name}`}
              disabled={on}
              onPress={() => {
                playHaptic('select');
                void addToShoppingList([name], null, 'nutrients');
              }}
              style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <Icon name={on ? 'checkmark' : 'add'} tint={color.accent} small />
              <AppText variant="small" weight="semibold">
                {name}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function NutrientCard({
  kind,
  hadToday,
  todayLine,
  week,
  weekLine,
  from,
  adds,
  daily,
  today,
}: {
  kind: DishTag;
  hadToday: boolean;
  todayLine: string;
  /** Null when the week is part of Plus and Plus isn't on. */
  week: readonly { date: LocalDate; had: boolean }[] | null;
  weekLine: string;
  from: string | null;
  adds: readonly string[];
  daily: string;
  today: LocalDate;
}) {
  return (
    <Card testID={`nutrient-${kind}`}>
      <View style={styles.head}>
        <IconTile name={ICON[kind]} tone={hadToday ? 'accent' : 'default'} />
        <View style={styles.flex}>
          <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
            {copy.feelGood.names[kind]}
          </AppText>
          <AppText variant="small" weight="semibold" tone={hadToday ? 'accent' : 'secondary'} testID={`nutrient-${kind}-today`}>
            {todayLine}
          </AppText>
        </View>
      </View>
      <AppText variant="small" tone="secondary">
        {copy.feelGood.whyNutrient[kind]}
      </AppText>
      {week ? (
        <View style={styles.week} testID={`nutrient-${kind}-week`}>
          <AppText weight="semibold">{weekLine}</AppText>
          <WeekDots days={week} today={today} />
          {from ? (
            <AppText variant="small" tone="secondary">
              {copy.feelGood.cameFrom(from)}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {adds.length > 0 ? <Adds kind={kind} foods={adds} /> : null}
      <AppText variant="small" tone="secondary">
        {`${copy.feelGood.daily(daily)} ${copy.feelGood.tips[kind]}`}
      </AppText>
    </Card>
  );
}

export function NutrientsScreen() {
  const foods = useFoodsNow();
  const userId = useSession().userId;
  const plus = usePlus(foods?.nowMs ?? 0);
  const invites = useStore(inviteStore);
  if (!foods) return <Redirect href="/" />;
  if (foods.waiting) return <HoldingScreen />;

  const { profile, now, today, prefs, nowMs } = foods;
  const { week, fiberTarget } = now;
  const gifted = invites.snapshot !== null && invites.userId === userId && giftedUntil(invites.snapshot.gifts, nowMs) !== null;
  const weekOpen = plus.active || gifted || !plus.offered;
  const who = { sex: profile.sex, age: ageOn(profile.birthDate, today), pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding };
  const turn = dayNumber(today);
  const fiberDay = week.fiber.days[week.fiber.days.length - 1];
  const plants = easyAddsFor(now.garden, plantsAvoided(profile.avoid), turn, ADDS);

  return (
    <Screen back={goBack} leaveID="nutrients-back">
      <ScreenHeader title={copy.feelGood.nutrientsTitle} line={copy.feelGood.nutrientsLine} testID="nutrients-title" />
      {(['iron', 'calcium'] as const).map((kind) => {
        const m = week[kind];
        const hadToday = m.days[m.days.length - 1].had;
        return (
          <NutrientCard
            key={kind}
            kind={kind}
            today={today}
            hadToday={hadToday}
            todayLine={hadToday ? copy.feelGood.gotIt : copy.feelGood.notYet}
            week={weekOpen ? m.days : null}
            weekLine={copy.feelGood.daysOf7(m.daysHad)}
            from={m.foods.length > 0 ? m.foods.slice(0, 4).map(nutrientFoodName).join(', ') : null}
            adds={mineralFoodsToAdd(kind, m.foods, prefs, turn, ADDS).map(nutrientFoodName)}
            daily={kind === 'calcium' ? amountText(calciumAmount(who)) : who.pregnantOrBreastfeeding && who.sex !== 'male' ? copy.feelGood.ironExpecting : amountText(ironAmount(who))}
          />
        );
      })}
      <NutrientCard
        kind="fiber"
        today={today}
        hadToday={fiberDay.hit}
        todayLine={copy.feelGood.fiberToday(fiberDay.grams, fiberTarget)}
        week={weekOpen ? week.fiber.days.map((d) => ({ date: d.date, had: d.hit })) : null}
        weekLine={week.fiber.averageG === null ? copy.feelGood.averageNone : copy.feelGood.averageFiber(week.fiber.averageG)}
        from={null}
        adds={plants.map((a) => plantByKey(a.key)?.name ?? a.shop)}
        daily={copy.feelGood.grams(fiberTarget)}
      />
      {weekOpen ? (
        plus.offered ? null : (
          <AppText variant="small" tone="secondary" testID="nutrients-later">
            {copy.feelGood.plusLater}
          </AppText>
        )
      ) : (
        <Card testID="nutrients-plus">
          <AppText variant="bodyLarge" weight="semibold">
            {copy.feelGood.plusTitle}
          </AppText>
          <AppText tone="secondary">{copy.feelGood.plusLine}</AppText>
          <SecondaryButton testID="nutrients-plus-open" label={copy.feelGood.plusOpen} onPress={() => router.push({ pathname: '/plus', params: { from: 'nutrients' } })} />
        </Card>
      )}
      <View style={styles.notes}>
        <AppText variant="small" weight="semibold">
          {copy.feelGood.noPills}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.feelGood.howCounted}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.feelGood.source}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  week: { gap: spacing.sm },
  dots: { flexDirection: 'row' },
  dotCell: { flex: 1, alignItems: 'center', gap: spacing.xxs },
  dot: { width: size.feelWeekDot, height: size.feelWeekDot, borderRadius: radius.pill, backgroundColor: color.track, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: color.accent },
  adds: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  chipOn: { backgroundColor: color.chosen },
  notes: { gap: spacing.sm },
}));
