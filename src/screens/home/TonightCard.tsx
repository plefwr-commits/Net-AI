// Home's "Tonight" card (Stage 22): what's planned for the meal now, with one
// tap into Chef mode. With nothing planned yet, a quiet link to plan the week.
// Dinner is handled: the same card for dinner opens the Tonight page, cooks for the
// whole table, and asks "What's for dinner?" when nothing is decided yet.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { LocalDate } from '@core/types.ts';
import type { DinnerAsk, DinnerRecord } from '@core/dinner.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { DishPhoto } from '@/components/DishPhoto.tsx';
import { Icon } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { cookPlanned } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { cookTonight, decideTonight } from '@/dinner/dinner.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { CookItButton } from '@/screens/cook/CookItButton.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const TONIGHT = { pathname: '/eat', params: { when: 'tonight' } } as const;

/** `dinner`: her dinner record, for the people who have it (null inside: no table yet). */
export function TonightCard({ dish, today, dinner = null }: { dish: PlannedDish; today: LocalDate; dinner?: DinnerRecord | null }) {
  const r = dish.recipe;
  return (
    <View style={styles.card} testID="tonight-card">
      <Pressable accessibilityRole="button" onPress={() => router.push(dinner ? TONIGHT : '/week')} style={({ pressed }) => [styles.head, { opacity: pressed ? opacity.pressed : opacity.full }]}>
        <Icon name="calendar" tint={color.protein} small />
        <AppText variant="small" weight="semibold" tone="protein" style={styles.flex}>
          {copy.weekPlan.tonight(dish.slot)}
        </AppText>
        <AppText variant="small" tone="secondary">
          {dinner ? (dinner.table ? copy.dinner.forTable(dinner.table.grownups, dinner.table.kids) : copy.dinner.title) : copy.weekPlan.title}
        </AppText>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Pressable>
      <DishPhoto name={r.name} testID="tonight-picture" />
      <AppText variant="bodyLarge" weight="semibold" testID="tonight-name">
        {r.name}
      </AppText>
      <AppText variant="small" weight="semibold" tone="protein">
        {copy.weekPlan.protein(r.proteinG)}
      </AppText>
      <CookItButton testID="tonight-cook" label={copy.weekPlan.tonightCook} detail={copy.chef.stepsCount(r.steps.length)} onPress={() => (dinner ? cookTonight(today, dish) : cookPlanned(today, dish))} />
    </View>
  );
}

/** Nothing decided yet: one tap decides it. The first time, it asks who's at the table. */
export function DinnerAskCard({ ask, record }: { ask: Omit<DinnerAsk, 'speed'>; record: DinnerRecord }) {
  const [busy, setBusy] = useState(false);
  async function decide() {
    if (!record.table) {
      router.push(TONIGHT);
      return;
    }
    if (busy) return;
    setBusy(true);
    playHaptic('milestone');
    await decideTonight(ask, 'any');
    setBusy(false);
    router.push({ pathname: '/eat', params: { when: 'tonight', fresh: '1' } });
  }
  return (
    <Card testID="dinner-ask-card" style={styles.askCard}>
      <View style={styles.ask}>
        <IconTile name="restaurant-outline" tone="accent" />
        <View style={styles.flex}>
          <AppText variant="bodyLarge" weight="semibold">
            {copy.dinner.homeTitle}
          </AppText>
          <AppText tone="secondary">{record.table ? copy.dinner.lineAsk(record.table.grownups, record.table.kids) : copy.dinner.homeLine}</AppText>
        </View>
      </View>
      <SecondaryButton testID="dinner-ask-decide" label={copy.dinner.decideForMe} onPress={() => void decide()} />
    </Card>
  );
}

export function PlanLink() {
  return (
    <View style={styles.link}>
      <TextLink inline testID="plan-week-link" label={copy.weekPlan.planLink} onPress={() => router.push('/week')} />
    </View>
  );
}

const styles = sheet(() => ({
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
  askCard: { gap: spacing.md },
  ask: { flexDirection: 'row', gap: spacing.md },
  link: { alignItems: 'flex-end' },
}));
