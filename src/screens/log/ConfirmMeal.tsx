// The confirm step for every way in: the estimated portion to confirm or adjust
// in one tap, then "Log it". Nothing is logged until the user taps it. A snapped
// meal leads with its photo, which says where it stays and can be left out.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { SERVING_STEPS } from '@core/meals.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { FreshLightChip } from '@/components/FreshLight.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy, formatGrams, formatNumber, formatServings } from '@/copy/en-US.ts';
import { type SnappedPhoto, useFreshLight } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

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

function Chip({ label, selected, onPress, testID, quarter = false }: { label: string; selected: boolean; onPress: () => void; testID?: string; quarter?: boolean }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[styles.chip, quarter ? styles.quarter : null, { borderColor: selected ? color.accent : color.border, backgroundColor: selected ? color.accentSoft : color.surface }]}
    >
      <AppText variant="small" weight={selected ? 'semibold' : 'medium'}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** What the meal comes to, protein first: the numbers change as the portion does. */
function Totals({ calories, protein }: { calories: number; protein: number }) {
  return (
    <Card style={styles.totals}>
      <View style={styles.totalsRow} accessible accessibilityLabel={copy.home.mealNumbers(calories, protein)} accessibilityLiveRegion="polite" testID="confirm-totals">
        <View style={styles.total}>
          <AppText variant="display" weight="bold" tone="protein" align="center" numberOfLines={1} adjustsFontSizeToFit style={styles.tails} testID="confirm-protein">
            {formatGrams(protein)}
          </AppText>
          <AppText variant="small" weight="semibold" tone="secondary" align="center">
            {copy.log.resultProtein}
          </AppText>
        </View>
        <View style={styles.rule} />
        <View style={styles.total}>
          <AppText variant="headline" weight="semibold" align="center" numberOfLines={1} adjustsFontSizeToFit testID="confirm-calories">
            {formatNumber(calories)}
          </AppText>
          <AppText variant="small" weight="semibold" tone="secondary" align="center">
            {copy.log.resultCalories}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

export function ConfirmMeal({
  item,
  choice,
  onChange,
  photo = null,
  photoKept = true,
  onLeavePhotoOut,
}: {
  item: ConfirmItem;
  choice: ConfirmChoice;
  onChange: (choice: ConfirmChoice) => void;
  /** The photo just taken, which goes with this meal. */
  photo?: SnappedPhoto | null;
  /** Off when photos aren't kept: it shows here, then it's gone. */
  photoKept?: boolean;
  onLeavePhotoOut?: () => void;
}) {
  // Stage 45: with numbers off, no calories or grams before it's logged.
  const numbersOff = useNumbersOff();
  const totals = confirmTotals(item, choice);
  const freshLight = useFreshLight();
  return (
    <View style={styles.wrap} testID="confirm-meal">
      {photo ? (
        <PhotoFrame uri={photo.uri} fresh={freshLight ? photo.fresh : null} label={copy.photos.of(item.name)} height={size.photoSnapped} testID="confirm-photo">
          {photoKept ? (
            <>
              {photo.fresh ? <FreshLightChip on={freshLight} testID="confirm-photo-light" /> : null}
              <View style={styles.stays} testID="confirm-photo-stays">
                <Icon name="lock-closed" small />
                <AppText variant="caption" weight="semibold">
                  {copy.photos.onlyHere}
                </AppText>
              </View>
              <Pressable
                testID="confirm-photo-out"
                accessibilityRole="button"
                accessibilityLabel={copy.photos.leaveOut}
                hitSlop={size.hitSlop}
                onPress={onLeavePhotoOut}
                style={({ pressed }) => [styles.out, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <Icon name="close" small />
              </Pressable>
            </>
          ) : null}
        </PhotoFrame>
      ) : null}
      <AppText variant="title" weight="bold">
        {item.name}
      </AppText>
      {item.isEstimate ? (
        <AppText variant="small" tone="secondary" testID="confirm-estimate">
          {copy.log.estimate}
        </AppText>
      ) : null}
      {numbersOff ? null : <Totals calories={totals.calories} protein={totals.protein} />}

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
        <View style={[styles.chips, styles.steps]}>
          {SERVING_STEPS.map((step) => (
            <Chip
              key={step}
              testID={`confirm-servings-${step}`}
              quarter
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
      ) : null}
    </View>
  );
}

/** Keeps a confirm choice per item; resets when the item changes. */
export function useConfirmChoice(): [ConfirmChoice, (c: ConfirmChoice) => void, () => void] {
  const [choice, setChoice] = useState<ConfirmChoice>({ portionIndex: 0, servings: 1 });
  return [choice, setChoice, () => setChoice({ portionIndex: 0, servings: 1 })];
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
  group: { gap: spacing.sm },
  stays: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  out: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: size.iconLg,
    height: size.iconLg,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totals: { paddingVertical: spacing.md },
  totalsRow: { flexDirection: 'row', alignItems: 'stretch' },
  total: { flex: 1, justifyContent: 'flex-end', gap: spacing.xxs, paddingHorizontal: spacing.sm },
  /** Room for the tail of the "g", which a one-line text would cut off. */
  tails: { paddingBottom: spacing.xs, marginBottom: -spacing.xs },
  rule: { width: size.hairline, backgroundColor: color.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  steps: { gap: spacing.xs },
  /** Eight steps in two even rows of four. */
  quarter: { flexGrow: 1, flexBasis: '22%', paddingHorizontal: spacing.xs },
  chip: {
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
