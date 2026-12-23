// Edit a logged meal's portion: one tap on a step changes it (optimistic).
// Editing never triggers a celebration or milestone. With onDelete it also
// offers Delete, which asks for a second tap so a slip can't lose a meal. The
// meal's photo sits by its name; one without a photo can get one here.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { mealCalories, mealProtein, type MealRecord, SERVING_STEPS } from '@core/meals.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { copy, formatServings } from '@/copy/en-US.ts';
import { useMealPhoto, useMealPhotos } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export interface PortionSheetProps {
  meal: MealRecord;
  onPick: (servings: number) => void;
  onClose: () => void;
  onDelete?: () => void;
  /** Off from Progress, which never shows calories. */
  showCalories?: boolean;
}

export function PortionSheet({ meal, onPick, onClose, onDelete, showCalories = true }: PortionSheetProps) {
  const [confirming, setConfirming] = useState(false);
  const photo = useMealPhoto(meal);
  const { ready, keep } = useMealPhotos();
  return (
    <View style={styles.scrim} testID="portion-sheet">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={copy.home.done} />
      <View style={styles.sheet}>
        <View style={styles.head}>
          {photo ? (
            <View style={styles.photo}>
              <PhotoFrame uri={photo.uri} label={copy.photos.of(meal.foodName)} testID="portion-photo" />
            </View>
          ) : null}
          <View style={styles.words}>
            <AppText variant="caption" tone="secondary">
              {copy.home.editPortionTitle}
            </AppText>
            <AppText variant="bodyLarge" weight="semibold" numberOfLines={2}>
              {meal.foodName}
            </AppText>
            <AppText variant="small" tone="secondary">
              {copy.home.servings(meal.servings, meal.portion)}
            </AppText>
          </View>
        </View>
        <View style={styles.steps}>
          {SERVING_STEPS.map((step) => {
            const selected = step === meal.servings;
            return (
              <Pressable
                key={step}
                testID={`servings-${step}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                aria-checked={selected}
                onPress={() => onPick(step)}
                style={[styles.step, { borderColor: selected ? color.accent : color.border, backgroundColor: selected ? color.accentSoft : color.surface }]}
              >
                <AppText variant="body" weight={selected ? 'semibold' : 'medium'}>
                  {formatServings(step)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="small" tone="secondary" align="center">
          {showCalories ? copy.home.mealNumbers(mealCalories(meal), mealProtein(meal)) : copy.home.mealProtein(mealProtein(meal))}
        </AppText>
        {ready && keep ? (
          <TextLink
            label={photo ? copy.photos.change : copy.photos.add}
            onPress={() => router.push({ pathname: '/snap', params: { meal: meal.id, name: meal.foodName, at: meal.loggedAt } })}
            testID="portion-snap"
          />
        ) : null}
        <TextLink label={copy.home.done} onPress={onClose} testID="portion-done" />
        {onDelete ? (
          <TextLink
            label={confirming ? copy.home.deleteConfirm : copy.home.deleteMeal}
            onPress={() => (confirming ? onDelete() : setConfirming(true))}
            testID="portion-delete"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: color.dim, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: size.sheetMaxWidth,
    alignSelf: 'center',
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  photo: { width: size.photoPortion, height: size.photoPortion },
  words: { flex: 1, gap: spacing.xxs },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.sm },
  step: {
    minWidth: size.fieldNarrow,
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
}));
