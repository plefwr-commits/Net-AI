// The day's plates in order, each with why it's hers. "Another" brings a new idea
// for one of them and leaves the rest as they are.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { MealKind } from '@core/aiSchemas.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { DishRow } from '@/components/DishRow.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { type HerMealsData, swapPlate } from '@/meal/herMeals.ts';
import { anotherFor, type MyPlate, type PlatesOn } from '@/meal/mealsNow.ts';
import { plateReason } from '@/meal/words.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, size, spacing } from '@/theme/tokens.ts';

/** Four plates are a day. With fewer, she hears why. */
const A_DAY = 4;

export function DayPlates({ on, data, onCook }: { on: PlatesOn; data: HerMealsData; onCook: (plate: MyPlate) => void }) {
  const t = copy.plates;
  const [only, setOnly] = useState<MealKind | null>(null);

  function another({ meal, recipe }: MyPlate) {
    const next = anotherFor(on, meal, data);
    playHaptic(next ? 'cardFlip' : 'select');
    setOnly(next ? null : meal);
    if (next) void swapPlate(on.date, meal, next.key, recipe.key);
  }

  if (on.plates.length === 0) {
    return (
      <AppText tone="secondary" testID="plates-none">
        {t.none}
      </AppText>
    );
  }
  return (
    <View style={styles.day} testID="plates-day">
      {on.plates.map((plate, i) => (
        // A new dish comes in by itself; the ones that stay don't move.
        <FadeIn key={`${on.date}-${plate.meal}-${plate.recipe.key}`} rise delayMs={i * duration.barStagger}>
          <PlateRow plate={plate} onCook={() => onCook(plate)} onAnother={() => another(plate)} />
          {only === plate.meal ? (
            <AppText variant="small" tone="secondary" accessibilityLiveRegion="polite" testID="plates-only">
              {t.only}
            </AppText>
          ) : null}
        </FadeIn>
      ))}
      {on.plates.length < A_DAY ? (
        <AppText variant="small" tone="secondary" testID="plates-few">
          {t.few}
        </AppText>
      ) : null}
    </View>
  );
}

function PlateRow({ plate, onCook, onAnother }: { plate: MyPlate; onCook: () => void; onAnother: () => void }) {
  const t = copy.plates;
  const numbersOff = useNumbersOff();
  const { meal, recipe, why, had, planned } = plate;
  const minutes = recipe.minutes > 0 ? recipe.minutes : null;
  const facts = minutes === null ? copy.weekPlan.protein(recipe.proteinG) : numbersOff ? copy.feelGood.dishMinutes(minutes) : copy.feelGood.dishLine(recipe.proteinG, minutes);
  return (
    <View style={styles.plate} testID={`plate-${meal}`}>
      <View style={styles.head}>
        <AppText variant="small" weight="semibold" tone="secondary">
          {copy.ideas.meals[meal]}
        </AppText>
        {had ? (
          <View style={styles.had} testID={`plate-had-${meal}`}>
            <Icon name="checkmark-circle" tint={color.accent} small />
            <AppText variant="small" weight="semibold" tone="accent">
              {t.had}
            </AppText>
          </View>
        ) : planned ? null : (
          <Pressable
            testID={`plate-another-${meal}`}
            accessibilityRole="button"
            accessibilityLabel={t.another(t.mealNames[meal])}
            hitSlop={size.hitSlop}
            onPress={onAnother}
            style={({ pressed }) => [styles.another, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name="shuffle" tint={color.accent} small />
            <AppText variant="small" weight="semibold" tone="accent">
              {t.swap}
            </AppText>
          </Pressable>
        )}
      </View>
      <DishRow
        testID={`plate-dish-${recipe.key}`}
        pressTestID={`plate-cook-${meal}`}
        name={recipe.name}
        hook={plateReason(why) ?? recipe.hook}
        detail={facts}
        accessibilityLabel={copy.feelGood.cook(recipe.name)}
        onPress={onCook}
      />
    </View>
  );
}

const styles = sheet(() => ({
  day: { gap: spacing.lg },
  plate: { gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.iconMd },
  had: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  another: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
}));
