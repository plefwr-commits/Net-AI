// One of today's meals. Swipe left for Edit and Delete (also available as
// accessibility actions). Shows "Still saving" after 3 seconds and a Retry
// link if a save failed; the meal never disappears while it waits.
// Stage 45: with numbers off it shows no calories or grams, and how full the
// meal left you once it's rated.

import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { mealCalories, mealProtein, type MealRecord } from '@core/meals.ts';
import type { MealSource } from '@core/types.ts';

import { useCalm } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { createSwipe } from '@/components/swipe.ts';
import { copy, formatGrams } from '@/copy/en-US.ts';
import type { MealSaveStatus } from '@/offline/outbox.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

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
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'edit') onEdit();
          if (event.nativeEvent.actionName === 'delete') onDelete();
        }}
      >
        <View style={[styles.source, { backgroundColor: SOURCE[meal.source].soft }]}>
          <Icon name={SOURCE[meal.source].icon} tint={SOURCE[meal.source].tint} />
        </View>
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
              <AppText variant="caption" weight="semibold" tone="accent">
                {felt}
              </AppText>
            </View>
          ) : null
        ) : (
          <View style={styles.numbers}>
            <View style={styles.proteinChip}>
              <AppText variant="small" weight="semibold" tone="protein">
                {formatGrams(mealProtein(meal))}
              </AppText>
            </View>
            {showCalories ? (
              <AppText variant="caption" weight="semibold" tone="secondary">
                {copy.home.mealCalories(mealCalories(meal))}
              </AppText>
            ) : null}
          </View>
        )}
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

/** Where a meal came from: its icon and color. */
const SOURCE: Record<MealSource, { icon: IconName; tint: string; soft: string }> = {
  photo: { icon: 'camera', tint: color.energyEnd, soft: color.accentSoft },
  search: { icon: 'search', tint: color.energyEnd, soft: color.accentSoft },
  barcode: { icon: 'barcode-outline', tint: color.energyEnd, soft: color.accentSoft },
  swap: { icon: 'swap-horizontal', tint: color.swap, soft: color.swapSoft },
  what_fits: { icon: 'sparkles', tint: color.gold, soft: color.proteinSoft },
  idea: { icon: 'bulb-outline', tint: color.gold, soft: color.proteinSoft },
  recent: { icon: 'repeat', tint: color.energyEnd, soft: color.accentSoft },
  manual: { icon: 'create-outline', tint: color.energyEnd, soft: color.accentSoft },
};

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surfaceRaised, borderWidth: size.borderWidth, borderColor: color.border },
  actions: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'flex-end' },
  action: { width: size.mealActionWidth, alignItems: 'center', justifyContent: 'center' },
  edit: { backgroundColor: color.surfaceRaised },
  delete: { backgroundColor: color.surfaceHigh },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: color.surface,
  },
  source: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
  numbers: { alignItems: 'flex-end', gap: spacing.xxs },
  proteinChip: { borderRadius: radius.pill, backgroundColor: color.proteinSoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  feltChip: { borderRadius: radius.pill, backgroundColor: color.accentSoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  failed: { alignItems: 'flex-end' },
});
