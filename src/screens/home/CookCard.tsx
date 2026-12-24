// Cook this (Stage 10), on Home: a high-protein recipe for the meal of the
// moment from the built-in library. Shuffle flips the card to the next one (a
// different first pick each day), the chips switch meals, and Let's cook opens
// the recipe to cook step by step. More ideas opens the AI deck. `inside` is the
// same card on "What should I eat?", where the row over it has its name and the
// rows under it go to the ideas and the cookbook.

import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { MEAL_KINDS, type MealKind } from '@core/aiSchemas.ts';
import { dishValue } from '@core/proteinValue.ts';
import { pickReason, type Recipe, type RecipePrefs, recipesFor, startIndex } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { DishPhoto } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ValueChip } from '@/components/ValueChip.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { createStore, useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { usePrices } from '@/value/prices.ts';

/** The meal picked on the card (null: the meal of the moment) and how many shuffles in. */
export const cookStore = createStore<{ meal: MealKind | null; offset: number }>({ meal: null, offset: 0 });

/** The recipe on the card, or null when nothing suits the eating style for that meal. */
export function currentRecipe(meal: MealKind, offset: number, today: LocalDate, prefs?: RecipePrefs): Recipe | null {
  const list = recipesFor(meal, prefs);
  if (list.length === 0) return null;
  return list[(startIndex(meal, today, prefs) + offset) % list.length];
}

export function CookCard({
  mealNow,
  today,
  cookedLately,
  prefs,
  onOpen,
  showCalories = true,
  inside = false,
}: {
  mealNow: MealKind;
  today: LocalDate;
  cookedLately: number;
  /** Stage 11: the eating style and focus the recipes follow. */
  prefs: RecipePrefs;
  onOpen: (recipe: Recipe) => void;
  /** Off in "Protein only" (Stage 29). */
  showCalories?: boolean;
  inside?: boolean;
}) {
  const reduceMotion = useReduceMotion();
  const state = useStore(cookStore);
  const meal = state.meal ?? mealNow;
  const recipe = currentRecipe(meal, state.offset, today, prefs);
  const reason = recipe ? pickReason(recipe, prefs) : null;
  // Stage 49: what 20 g of its protein costs.
  const prices = usePrices();
  const value = recipe ? dishValue(recipe, prices) : null;
  const tailored = prefs.diet !== 'any' || prefs.avoid.length > 0 || (prefs.practices?.length ?? 0) > 0;
  const [flip] = useState(() => new Animated.Value(0));

  function change(next: { meal: MealKind | null; offset: number }) {
    playHaptic('cardFlip');
    if (reduceMotion) {
      cookStore.set(next);
      return;
    }
    Animated.timing(flip, { toValue: 1, duration: duration.cardFlip / 2, useNativeDriver: true }).start(() => {
      cookStore.set(next);
      Animated.timing(flip, { toValue: 0, duration: duration.cardFlip / 2, useNativeDriver: true }).start();
    });
  }

  const turn = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] });

  return (
    <View style={styles.wrap} testID="cook-card">
      <View style={styles.head}>
        {inside ? (
          <View style={styles.flex} />
        ) : (
          <AppText weight="semibold" style={styles.flex}>
            {copy.cook.title}
          </AppText>
        )}
        <Pressable
          testID="cook-shuffle"
          accessibilityRole="button"
          accessibilityLabel={copy.cook.shuffle}
          hitSlop={size.hitSlop}
          onPress={() => change({ meal: state.meal, offset: state.offset + 1 })}
          style={({ pressed }) => [styles.shuffle, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="shuffle" tint={color.textSecondary} small />
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.cook.shuffle}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.meals}>
        {MEAL_KINDS.map((k) => (
          <Pressable
            key={k}
            testID={`cook-meal-${k}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: k === meal }}
            aria-checked={k === meal}
            onPress={() => (k === meal ? null : change({ meal: k, offset: 0 }))}
            style={[styles.mealChip, k === meal && styles.mealChipOn]}
          >
            <AppText variant="caption" weight="semibold" tone={k === meal ? 'default' : 'secondary'}>
              {copy.ideas.meals[k]}
            </AppText>
          </Pressable>
        ))}
      </View>

      {recipe ? (
        <Animated.View style={{ transform: [{ perspective: size.flipPerspective }, { rotateY: turn }] }}>
          <Pressable testID="cook-open" accessibilityRole="button" accessibilityHint={copy.cook.openHint} onPress={() => onOpen(recipe)} style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}>
            <DishPhoto name={recipe.name} testID="cook-picture" />
            <View style={styles.flex}>
              <AppText variant="title" weight="bold" testID="cook-name">
                {recipe.name}
              </AppText>
              <AppText variant="small" tone="secondary" numberOfLines={2}>
                {recipe.hook}
              </AppText>
              <View style={styles.chips}>
                <View style={[styles.chip, styles.proteinChip]}>
                  <AppText variant="caption" weight="semibold" tone="protein">
                    {copy.cook.protein(recipe.proteinG)}
                  </AppText>
                </View>
                <View style={styles.chip}>
                  <AppText variant="caption" weight="semibold">
                    {copy.cook.minutes(recipe.minutes)}
                  </AppText>
                </View>
                {showCalories ? (
                  <View style={styles.chip}>
                    <AppText variant="caption" weight="semibold" tone="secondary">
                      {copy.cook.calories(recipe.calories)}
                    </AppText>
                  </View>
                ) : null}
                {value ? <ValueChip per20g={value.per20g} tier={value.tier} short testID="cook-value" /> : null}
              </View>
              {reason ? (
                <AppText variant="caption" tone="secondary" testID="cook-reason">
                  {copy.cook.reason(reason)}
                </AppText>
              ) : tailored ? (
                <AppText variant="caption" tone="secondary" testID="cook-reason">
                  {copy.cook.fitsYou(prefs.diet)}
                </AppText>
              ) : null}
              <AppText variant="small" weight="semibold" tone="accent">
                {copy.cook.letsCook}
              </AppText>
            </View>
          </Pressable>
        </Animated.View>
      ) : (
        <AppText tone="secondary" testID="cook-none">
          {copy.cook.noneFit}
        </AppText>
      )}

      <View style={styles.foot}>
        {cookedLately > 0 ? (
          <AppText variant="caption" tone="secondary" style={styles.flex} testID="cook-count">
            {copy.cook.cooked(cookedLately)}
          </AppText>
        ) : (
          <View style={styles.flex} />
        )}
        {inside ? null : (
          <>
            <TextLink inline label={copy.cookbook.open} onPress={() => router.push('/cookbook')} testID="cook-cookbook" />
            <TextLink inline label={copy.cook.moreIdeas} onPress={() => router.navigate('/ideas')} testID="cook-more" />
          </>
        )}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, gap: spacing.xxs },
  shuffle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  meals: { flexDirection: 'row', gap: spacing.xs },
  mealChip: {
    flex: 1,
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    paddingVertical: spacing.xs + spacing.xxs,
    backgroundColor: color.surface,
  },
  mealChipOn: { borderColor: color.borderGold, backgroundColor: color.chosen },
  card: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  cardPressed: { backgroundColor: color.surfaceRaised },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginVertical: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, backgroundColor: color.surfaceRaised },
  proteinChip: { backgroundColor: color.proteinSoft },
  foot: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
