// One of today's meals. Swipe left for Edit and Delete (also available as
// accessibility actions). Shows "Still saving" after 3 seconds and a Retry
// link if a save failed; the meal never disappears while it waits.

import { useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { mealCalories, mealProtein, type MealRecord } from '@core/meals.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';
import type { MealSaveStatus } from '@/offline/outbox.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

export interface MealRowProps {
  meal: MealRecord;
  status: MealSaveStatus;
  onEdit: () => void;
  onDelete: () => void;
  onRetry: () => void;
}

const ACTIONS_WIDTH = size.mealActionWidth * 2;

/** The row's swipe: its offset, the gesture, and a snap open or shut. */
function createSwipe() {
  const translate = new Animated.Value(0);
  let isOpen = false;
  const snap = (open: boolean) => {
    isOpen = open;
    Animated.timing(translate, { toValue: open ? -ACTIONS_WIDTH : 0, duration: duration.swipeSnap, useNativeDriver: true }).start();
  };
  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > size.swipeStartSlop && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_e, g) => {
      const base = isOpen ? -ACTIONS_WIDTH : 0;
      translate.setValue(Math.min(0, Math.max(-ACTIONS_WIDTH, base + g.dx)));
    },
    onPanResponderRelease: (_e, g) => {
      const base = isOpen ? -ACTIONS_WIDTH : 0;
      snap(base + g.dx < -size.swipeOpenThreshold);
    },
    onPanResponderTerminate: () => snap(isOpen),
  });
  return { translate, responder, snap };
}

export function MealRow({ meal, status, onEdit, onDelete, onRetry }: MealRowProps) {
  const [{ translate, responder, snap }] = useState(createSwipe);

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
        accessibilityLabel={`${meal.foodName}, ${copy.home.mealNumbers(mealCalories(meal), mealProtein(meal))}`}
        accessibilityActions={[
          { name: 'edit', label: copy.home.edit },
          { name: 'delete', label: copy.home.delete },
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'edit') onEdit();
          if (event.nativeEvent.actionName === 'delete') onDelete();
        }}
      >
        <View style={styles.text}>
          <AppText variant="body" weight="semibold" numberOfLines={1}>
            {meal.foodName}
          </AppText>
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {copy.home.servings(meal.servings, meal.portion)}
          </AppText>
          <AppText variant="small" tone="muted">
            {copy.home.mealNumbers(mealCalories(meal), mealProtein(meal))}
          </AppText>
        </View>
        {status === 'still_saving' ? (
          <AppText variant="caption" tone="muted" testID={`meal-status-${meal.id}`}>
            {copy.log.stillSaving}
          </AppText>
        ) : null}
        {status === 'failed' ? (
          <View style={styles.failed}>
            <AppText variant="caption" tone="muted" testID={`meal-status-${meal.id}`}>
              {copy.log.saveFailed}
            </AppText>
            <TextLink label={copy.log.retry} onPress={onRetry} testID={`meal-retry-${meal.id}`} />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surfaceRaised },
  actions: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'flex-end' },
  action: { width: size.mealActionWidth, alignItems: 'center', justifyContent: 'center' },
  edit: { backgroundColor: color.surfaceRaised },
  delete: { backgroundColor: color.surfaceHigh },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: color.surface,
  },
  text: { flex: 1, gap: spacing.xxs },
  failed: { alignItems: 'flex-end' },
});
