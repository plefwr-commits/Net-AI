// One of today's meals. Tap it to change the portion or the photo; swipe left
// for Edit and Delete (also available as accessibility actions). Shows "Still saving" after 3 seconds and a Retry
// link if a save failed; the meal never disappears while it waits.
// Stage 45: with numbers off it shows no calories or grams, and how full the
// meal left you once it's rated. A meal with a photo (or a dish you've snapped
// before) starts with it; tapping the photo opens it.

import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { mealCalories, mealProtein, type MealRecord } from '@core/meals.ts';
import type { MealSource } from '@core/types.ts';

import { useCalm } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { MealThumb, openPhoto } from '@/components/MealThumb.tsx';
import { createSwipe } from '@/components/swipe.ts';
import { copy, formatGrams } from '@/copy/en-US.ts';
import type { MealSaveStatus } from '@/offline/outbox.ts';
import { useMealPhoto } from '@/photos/mealPhotos.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export interface MealRowProps {
  meal: MealRecord;
  status: MealSaveStatus;
  onEdit: () => void;
  onDelete: () => void;
  onRetry: () => void;
  /** Off in "Protein only" (Stage 29). */
  showCalories?: boolean;
}

const ACTIONS_WIDTH = size.mealActionWidth * 2;

export function MealRow({ meal, status, onEdit, onDelete, onRetry, showCalories = true }: MealRowProps) {
  const [{ translate, responder, snap }] = useState(() => createSwipe(ACTIONS_WIDTH));
  const calm = useCalm();
  const numbersOff = calm.numbersOff;
  const photo = useMealPhoto(meal);
  const after = calm.fullness.find((e) => e.mealId === meal.id)?.after ?? null;
  const felt = after !== null ? copy.calm.afterLevels[after - 1] : null;

  const act = (action: () => void) => () => {
    snap(false);
    action();
  };

  return (
    <View style={styles.wrap} testID={`meal-${meal.id}`}>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" testID={`meal-edit-${meal.id}`} onPress={act(onEdit)} style={[styles.action, styles.edit]}>
          <AppText variant="small" weight="semibold" tone="accent">
            {copy.home.edit}
          </AppText>
        </Pressable>
        <Pressable accessibilityRole="button" testID={`meal-delete-${meal.id}`} onPress={act(onDelete)} style={[styles.action, styles.delete]}>
          <AppText variant="small" weight="semibold">
            {copy.home.delete}
          </AppText>
        </Pressable>
      </View>
      <Animated.View
        {...responder.panHandlers}
        style={[styles.row, { transform: [{ translateX: translate }] }]}
        accessible
        accessibilityLabel={
          numbersOff
            ? [meal.foodName, copy.home.servings(meal.servings, meal.portion), felt ? copy.calm.fullnessChip(felt) : null].filter(Boolean).join(', ')
            : `${meal.foodName}, ${showCalories ? copy.home.mealNumbers(mealCalories(meal), mealProtein(meal)) : copy.home.mealProtein(mealProtein(meal))}`
        }
        accessibilityActions={[
          { name: 'edit', label: copy.home.edit },
          { name: 'delete', label: copy.home.delete },
          ...(photo ? [{ name: 'photo', label: copy.photos.see }] : []),
        ]}
        onAccessibilityTap={onEdit}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'edit') onEdit();
          if (event.nativeEvent.actionName === 'delete') onDelete();
          if (event.nativeEvent.actionName === 'photo' && photo) openPhoto(photo.id);
        }}
      >
        <MealThumb meal={meal} icon={SOURCE_ICON[meal.source]} testID={`meal-photo-${meal.id}`} />
        <Pressable testID={`meal-open-${meal.id}`} accessibilityRole="button" onPress={act(onEdit)} style={({ pressed }) => [styles.open, { opacity: pressed ? opacity.pressed : opacity.full }]}>
          <View style={styles.text}>
            <AppText variant="body" weight="semibold" numberOfLines={1}>
              {meal.foodName}
            </AppText>
            <AppText variant="small" tone="secondary" numberOfLines={1}>
              {copy.home.servings(meal.servings, meal.portion)}
            </AppText>
          </View>
          {numbersOff ? (
            felt ? (
              <View style={styles.feltChip} testID={`meal-felt-${meal.id}`}>
                <AppText variant="caption" weight="semibold">
                  {felt}
                </AppText>
              </View>
            ) : null
          ) : (
            <View style={styles.numbers}>
              <AppText weight="semibold" tone="protein">
                {formatGrams(mealProtein(meal))}
              </AppText>
              {showCalories ? (
                <AppText variant="caption" tone="secondary">
                  {copy.home.mealCalories(mealCalories(meal))}
                </AppText>
              ) : null}
            </View>
          )}
        </Pressable>
        {status === 'still_saving' ? (
          <AppText variant="caption" tone="secondary" testID={`meal-status-${meal.id}`}>
            {copy.log.stillSaving}
          </AppText>
        ) : null}
        {status === 'failed' ? (
          <View style={styles.failed}>
            <AppText variant="caption" tone="secondary" testID={`meal-status-${meal.id}`}>
              {copy.log.saveFailed}
            </AppText>
            <TextLink label={copy.log.retry} onPress={onRetry} testID={`meal-retry-${meal.id}`} />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Where a meal came from. */
export const SOURCE_ICON: Record<MealSource, IconName> = {
  photo: 'camera-outline',
  search: 'search-outline',
  barcode: 'barcode-outline',
  swap: 'swap-horizontal-outline',
  what_fits: 'sparkles-outline',
  idea: 'bulb-outline',
  recent: 'repeat-outline',
  manual: 'create-outline',
};

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surfaceRaised, borderWidth: size.hairline, borderColor: color.border },
  actions: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'flex-end' },
  action: { width: size.mealActionWidth, alignItems: 'center', justifyContent: 'center' },
  edit: { backgroundColor: color.surfaceRaised },
  delete: { backgroundColor: color.surfaceHigh },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + spacing.xxs,
    minHeight: size.rowMin,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: color.surface,
  },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin },
  text: { flex: 1, gap: spacing.xxs },
  numbers: { alignItems: 'flex-end', gap: spacing.xxs },
  feltChip: { borderRadius: radius.pill, backgroundColor: color.surfaceHigh, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  failed: { alignItems: 'flex-end' },
});
