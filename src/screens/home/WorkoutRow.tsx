// One of today's workouts. Swipe left to delete (also an accessibility
// action). There is no edit: delete it and log it again.

import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import type { WorkoutRecord } from '@core/workouts.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { createSwipe } from '@/components/swipe.ts';
import { copy } from '@/copy/en-US.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';
import { ACTIVITY_ICON } from '@/workouts/activityIcons.ts';

export interface WorkoutRowProps {
  workout: WorkoutRecord;
  /** What it added to today's max (0 with the share off). */
  added: number;
  onDelete: () => void;
  /** Off in "Protein only" (Stage 29). */
  showCalories?: boolean;
}

export function WorkoutRow({ workout, added, onDelete, showCalories = true }: WorkoutRowProps) {
  const [{ translate, responder, snap }] = useState(() => createSwipe(size.mealActionWidth));
  const name = workout.note ? copy.workouts.row(workout.note, workout.minutes) : copy.workouts.row(copy.workout.activities[workout.activity], workout.minutes);

  return (
    <View style={styles.wrap} testID={`workout-${workout.id}`}>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          testID={`workout-delete-${workout.id}`}
          onPress={() => {
            snap(false);
            onDelete();
          }}
          style={styles.action}
        >
          <AppText variant="small" weight="semibold">
            {copy.home.delete}
          </AppText>
        </Pressable>
      </View>
      <Animated.View
        {...responder.panHandlers}
        style={[styles.row, { transform: [{ translateX: translate }] }]}
        accessible
        accessibilityLabel={showCalories ? `${name}, ${copy.workouts.burn(workout.burnLogged)}` : name}
        accessibilityActions={[{ name: 'delete', label: copy.home.delete }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'delete') onDelete();
        }}
      >
        <View style={styles.icon}>
          <Icon name={ACTIVITY_ICON[workout.activity]} tint={color.workout} />
        </View>
        <View style={styles.text}>
          <AppText variant="body" weight="semibold" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="small" tone="secondary" numberOfLines={1}>
            {showCalories ? `${copy.workout.intensities[workout.intensity]}, ${copy.workouts.burn(workout.burnLogged)}` : copy.workout.intensities[workout.intensity]}
          </AppText>
        </View>
        {added > 0 && showCalories ? (
          <View style={styles.chip}>
            <AppText variant="small" weight="semibold" tone="energy">
              {copy.workouts.added(added)}
            </AppText>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surfaceHigh, borderWidth: size.borderWidth, borderColor: color.border },
  actions: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'flex-end' },
  action: { width: size.mealActionWidth, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceHigh },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, backgroundColor: color.surface },
  icon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: color.workoutSoft },
  text: { flex: 1, gap: spacing.xxs },
  chip: { borderRadius: radius.pill, backgroundColor: color.workoutSoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
});
