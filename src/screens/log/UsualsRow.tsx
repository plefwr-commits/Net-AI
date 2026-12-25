// "Your usuals": the meals logged most (and most at this time of day), one tap
// each to log again with the same portion, with your own photo of it when you
// have one. Scrolls sideways; hidden until there is something to show.

import { Pressable, ScrollView, View } from 'react-native';

import { mealCalories, mealProtein } from '@core/meals.ts';
import type { Usual } from '@core/usuals.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { DishPhoto } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function UsualsRow({ usuals, onLog, showCalories = true }: { usuals: readonly Usual[]; onLog: (usual: Usual) => void; showCalories?: boolean }) {
  const numbersOff = useNumbersOff();
  if (usuals.length === 0) return null;
  return (
    <View style={styles.wrap} testID="usuals">
      <View style={styles.header}>
        <Icon name="repeat" tint={color.accent} />
        <AppText variant="small" weight="semibold">
          {copy.usuals.title}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {copy.usuals.hint}
        </AppText>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {usuals.map((u) => (
          <Pressable
            key={u.key}
            testID={`usual-${u.key}`}
            accessibilityRole="button"
            accessibilityLabel={copy.usuals.logAgain(u.foodName)}
            onPress={() => onLog(u)}
            style={({ pressed }) => [styles.card, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <DishPhoto name={u.foodName} height={size.usualPhoto} testID={`usual-${u.key}-photo`} />
            <AppText variant="small" weight="semibold" numberOfLines={3}>
              {u.foodName}
            </AppText>
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {copy.home.servings(u.servings, u.portion)}
            </AppText>
            {numbersOff ? null : (
              <View style={styles.numbers} accessible accessibilityLabel={showCalories ? copy.usuals.numbers(mealProtein(u), mealCalories(u)) : copy.swap.proteinChip(mealProtein(u))}>
                <View style={styles.chip}>
                  <AppText variant="caption" weight="semibold" tone="protein" numberOfLines={1}>
                    {copy.swap.proteinChip(mealProtein(u))}
                  </AppText>
                </View>
                {showCalories ? (
                  <AppText variant="caption" weight="semibold" tone="secondary" numberOfLines={1}>
                    {copy.swap.caloriesChip(mealCalories(u))}
                  </AppText>
                ) : null}
              </View>
            )}
            {u.count > 1 ? (
              <AppText variant="caption" weight="semibold" tone="accent">
                {copy.usuals.times(u.count)}
              </AppText>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  row: { gap: spacing.sm, paddingRight: spacing.md },
  card: {
    width: size.usualCard,
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.xs, rowGap: spacing.xxs },
  chip: { alignSelf: 'flex-start', borderRadius: radius.pill, backgroundColor: color.proteinSoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
}));
