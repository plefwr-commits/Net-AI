// The confirm step for every way in: the estimated portion to confirm or adjust
// in one tap, then "Log it". Nothing is logged until the user taps it.

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SERVING_STEPS } from '@core/meals.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { copy, formatServings } from '@/copy/en-US.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import type { ConfirmItem } from '@/log/foods.ts';

export interface ConfirmChoice {
  portionIndex: number;
  servings: number;
}

export function confirmTotals(item: ConfirmItem, choice: ConfirmChoice) {
  const portion = item.portions[choice.portionIndex] ?? item.portions[0];
  return {
    calories: Math.round(portion.caloriesPerServing * choice.servings),
    protein: Math.round(portion.proteinGPerServing * choice.servings * 10) / 10,
  };
}

function Chip({ label, selected, onPress, testID }: { label: string; selected: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[styles.chip, { borderColor: selected ? color.accent : color.border, backgroundColor: selected ? color.accentSoft : color.surface }]}
    >
      <AppText variant="small" weight={selected ? 'semibold' : 'medium'}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function ConfirmMeal({
  item,
  choice,
  onChange,
}: {
  item: ConfirmItem;
  choice: ConfirmChoice;
  onChange: (choice: ConfirmChoice) => void;
}) {
  // Stage 45: with numbers off, no calories or grams before it's logged.
  const numbersOff = useNumbersOff();
  const totals = confirmTotals(item, choice);
  return (
    <View style={styles.wrap} testID="confirm-meal">
      <AppText variant="title" weight="bold">
        {item.name}
      </AppText>
      {item.isEstimate ? (
        <AppText variant="small" tone="secondary" testID="confirm-estimate">
          {copy.log.estimate}
        </AppText>
      ) : null}

      {item.portions.length > 1 ? (
        <View style={styles.group}>
          <AppText variant="small" weight="semibold">
            {copy.log.portionLabel}
          </AppText>
          <View style={styles.chips}>
            {item.portions.map((p, i) => (
              <Chip
                key={`${p.label}-${i}`}
                testID={`portion-${i}`}
                label={p.label}
                selected={i === choice.portionIndex}
                onPress={() => onChange({ ...choice, portionIndex: i })}
              />
            ))}
          </View>
        </View>
      ) : (
        <AppText tone="secondary">{item.portions[0]?.label}</AppText>
      )}

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.log.howMuch}
        </AppText>
        <View style={styles.chips}>
          {SERVING_STEPS.map((step) => (
            <Chip
              key={step}
              testID={`confirm-servings-${step}`}
              label={formatServings(step)}
              selected={step === choice.servings}
              onPress={() => onChange({ ...choice, servings: step })}
            />
          ))}
        </View>
      </View>

      {numbersOff ? (
        <AppText weight="semibold" tone="secondary" testID="confirm-totals">
          {copy.calm.logQuiet}
        </AppText>
      ) : (
        <AppText variant="bodyLarge" weight="semibold" testID="confirm-totals">
          {copy.home.mealNumbers(totals.calories, totals.protein)}
        </AppText>
      )}
    </View>
  );
}

/** Keeps a confirm choice per item; resets when the item changes. */
export function useConfirmChoice(): [ConfirmChoice, (c: ConfirmChoice) => void, () => void] {
  const [choice, setChoice] = useState<ConfirmChoice>({ portionIndex: 0, servings: 1 });
  return [choice, setChoice, () => setChoice({ portionIndex: 0, servings: 1 })];
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
