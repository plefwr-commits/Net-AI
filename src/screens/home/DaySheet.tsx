// One day, told well: a big orb of the day's protein, a line about how it went
// (only ever what went well), and the meals, swaps and workouts. Slides up
// from the bottom (instant with Reduce Motion). Tap outside or Close to leave.
// An earlier day this week offers "Add a meal" for one that was forgotten
// (Stage 8); the meal just added there is marked. A tapped meal can have its
// portion changed or be deleted (Stage 9).

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { isoWeekday } from '@core/days.ts';
import type { DayStory } from '@core/dayOrbs.ts';
import { mealCalories, mealProtein } from '@core/meals.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { MealThumb } from '@/components/MealThumb.tsx';
import { MiniOrb } from '@/components/MiniOrb.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy, formatGrams } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { ACTIVITY_ICON } from '@/workouts/activityIcons.ts';

import { SOURCE_ICON } from './MealRow.tsx';

export function DaySheet({
  story,
  today,
  onClose,
  onAdd,
  addedMealId = null,
  onEditMeal,
  showCalories = true,
}: {
  story: DayStory;
  today: string;
  onClose: () => void;
  /** Set for a day a forgotten meal can be added to. */
  onAdd?: () => void;
  addedMealId?: string | null;
  /** A meal was tapped: change its portion or delete it. */
  onEditMeal?: (mealId: string) => void;
  /** Off from Progress, which never shows calories. */
  showCalories?: boolean;
}) {
  const reduceMotion = useReduceMotion();
  const [slide] = useState(() => new Animated.Value(reduceMotion ? 0 : size.sheetSlide));
  useEffect(() => {
    if (reduceMotion) return;
    const rise = Animated.timing(slide, { toValue: 0, duration: duration.sheetIn, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    rise.start();
    return () => rise.stop();
  }, [slide, reduceMotion]);

  const [, month, day] = story.date.split('-').map(Number);
  const weekday = copy.weekdays[isoWeekday(story.date) - 1];
  const title = copy.days.title(weekday, copy.monthsLong[month - 1], day);
  // Stage 45: with numbers off, the day is its meals (no grams or calories).
  const numbersOff = useNumbersOff();
  const fill = numbersOff ? Math.min(1, story.meals.length / 3) : story.targetG > 0 ? story.proteinG / story.targetG : 0;

  return (
    <View style={styles.scrim} testID="day-sheet">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={copy.days.close} />
      <Animated.View style={[styles.sheet, { transform: [{ translateY: slide }] }]}>
        <View style={styles.handle} />
        {story.date === today ? (
          <AppText variant="small" weight="semibold" tone="accent">
            {copy.days.today}
          </AppText>
        ) : null}
        <AppText variant="title" weight="bold" accessibilityRole="header" testID="day-title">
          {title}
        </AppText>
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.hero}>
            <MiniOrb fill={fill} hit={story.kind === 'hit'} diameter={size.dayOrb}>
              {numbersOff ? (
                <RollingNumber testID="day-meals-count" value={story.meals.length} variant="title" weight="bold" align="center" />
              ) : (
                <RollingNumber value={story.proteinG} format={(n) => formatGrams(n)} variant="title" weight="bold" align="center" />
              )}
            </MiniOrb>
            <View style={styles.heroText}>
              <AppText variant="small" weight="semibold" tone="secondary">
                {numbersOff ? copy.calm.mealsWord(story.meals.length) : copy.days.proteinOf(story.targetG)}
              </AppText>
              <AppText weight="semibold" tone={story.kind === 'hit' && !numbersOff ? 'gold' : 'default'} testID="day-line">
                {numbersOff ? copy.calm.calmLine(story.meals.length) : copy.days.lines[story.kind]}
              </AppText>
              <View style={styles.chips}>
                <Chip text={copy.days.meals(story.meals.length)} />
                {story.swaps > 0 ? <Chip text={copy.days.swaps(story.swaps)} tint={color.swapSoft} /> : null}
                {showCalories && !numbersOff && story.calories > 0 ? <Chip text={copy.days.energy(story.calories)} /> : null}
              </View>
            </View>
          </View>

          {story.meals.length > 0 ? (
            <View style={styles.list}>
              <AppText variant="small" weight="semibold">
                {copy.days.mealsTitle}
              </AppText>
              {story.meals.map((m) => (
                <Pressable
                  key={m.id}
                  disabled={!onEditMeal}
                  onPress={() => onEditMeal?.(m.id)}
                  accessibilityRole={onEditMeal ? 'button' : undefined}
                  accessibilityLabel={
                    numbersOff ? m.foodName : `${m.foodName}, ${showCalories ? copy.home.mealNumbers(mealCalories(m), mealProtein(m)) : copy.home.mealProtein(mealProtein(m))}`
                  }
                  accessibilityHint={onEditMeal ? copy.days.mealHint : undefined}
                  style={({ pressed }) => [styles.item, m.id === addedMealId && styles.added, pressed && styles.pressed]}
                  testID={`day-meal-${m.id}`}
                >
                  <MealThumb meal={m} icon={SOURCE_ICON[m.source]} tappable={false} testID={`day-meal-photo-${m.id}`} />
                  <View style={styles.flex}>
                    <AppText variant="small" weight="semibold" numberOfLines={1}>
                      {m.foodName}
                    </AppText>
                    {m.id === addedMealId ? (
                      <AppText variant="caption" weight="semibold" tone="accent">
                        {copy.days.added}
                      </AppText>
                    ) : null}
                  </View>
                  {numbersOff ? null : (
                    <AppText variant="small" weight="semibold" tone="protein">
                      {formatGrams(mealProtein(m))}
                    </AppText>
                  )}
                  {showCalories && !numbersOff ? (
                    <AppText variant="caption" tone="secondary">
                      {copy.home.mealCalories(mealCalories(m))}
                    </AppText>
                  ) : null}
                  {onEditMeal ? <Icon name="chevron-forward" tint={color.textMuted} /> : null}
                </Pressable>
              ))}
            </View>
          ) : null}

          {story.workouts.length > 0 ? (
            <View style={styles.list}>
              <AppText variant="small" weight="semibold">
                {copy.days.workoutsTitle}
              </AppText>
              {story.workouts.map((w) => (
                <View key={w.id} style={styles.item}>
                  <Icon name={ACTIVITY_ICON[w.activity]} tint={color.workout} />
                  <AppText variant="small" weight="semibold" style={styles.flex}>
                    {copy.workouts.row(copy.workout.activities[w.activity], w.minutes)}
                  </AppText>
                  {showCalories && !numbersOff ? (
                    <AppText variant="caption" tone="secondary">
                      {copy.workouts.burn(w.burnLogged)}
                    </AppText>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
        {onAdd ? (
          <SecondaryButton testID="day-add" label={copy.days.add(weekday)} onPress={onAdd} leading={<Icon name="add" tint={color.accent} />} />
        ) : null}
        {story.meals.length > 0 && story.date <= today ? (
          <TextLink
            testID="day-recap"
            label={copy.dayRecap.card.tapToSee}
            onPress={() => {
              onClose();
              router.push({ pathname: '/recap', params: { date: story.date } });
            }}
          />
        ) : null}
        <TextLink label={copy.days.close} onPress={onClose} testID="day-close" />
      </Animated.View>
    </View>
  );
}

function Chip({ text, tint = color.surfaceRaised }: { text: string; tint?: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: tint }]}>
      <AppText variant="caption" weight="semibold">
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: color.dim, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: size.sheetMaxWidth,
    maxHeight: '85%',
    alignSelf: 'center',
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.xl,
    gap: spacing.xs,
  },
  handle: { alignSelf: 'center', width: size.iconLg * 1.5, height: size.pageDot / 2, borderRadius: radius.pill, backgroundColor: color.border },
  body: { gap: spacing.lg, paddingVertical: spacing.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  heroText: { flex: 1, gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  added: {
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surfaceRaised,
    padding: spacing.sm,
  },
  pressed: { opacity: opacity.pressed },
  flex: { flex: 1 },
});
