// Home's "Tonight" card (Stage 22): what's planned for the meal now, with one
// tap into Chef mode. With nothing planned yet, a quiet link to plan the week.

import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { LocalDate } from '@core/types.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { FoodImage } from '@/components/FoodImage.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cookPlanned } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { CookItButton } from '@/screens/cook/CookItButton.tsx';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function TonightCard({ dish, today }: { dish: PlannedDish; today: LocalDate }) {
  const r = dish.recipe;
  return (
    <View style={styles.card} testID="tonight-card">
      <Pressable accessibilityRole="button" onPress={() => router.push('/week')} style={({ pressed }) => [styles.head, { opacity: pressed ? opacity.pressed : opacity.full }]}>
        <Icon name="calendar" tint={color.protein} small />
        <AppText variant="small" weight="semibold" tone="protein" style={styles.flex}>
          {copy.weekPlan.tonight(dish.slot)}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.weekPlan.title}
        </AppText>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Pressable>
      <FoodImage name={r.name} emoji={r.emoji} height={size.foodImageIdea} testID="tonight-picture" />
      <AppText variant="bodyLarge" weight="semibold" testID="tonight-name">
        {r.name}
      </AppText>
      <AppText variant="small" weight="semibold" tone="protein">
        {copy.weekPlan.protein(r.proteinG)}
      </AppText>
      <CookItButton testID="tonight-cook" label={copy.weekPlan.tonightCook} detail={copy.chef.stepsCount(r.steps.length)} onPress={() => cookPlanned(today, dish)} />
    </View>
  );
}

export function PlanLink() {
  return (
    <View style={styles.link}>
      <TextLink inline testID="plan-week-link" label={copy.weekPlan.planLink} onPress={() => router.push('/week')} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: size.touchMin },
  flex: { flex: 1 },
  link: { alignItems: 'flex-end' },
});
