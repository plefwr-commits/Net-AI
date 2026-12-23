// Eating out (Stage 36): one order on the menu. The top one wears "Most
// protein"; the rest are ranked. Power-up chips add protein to it (and add the
// order if it wasn't in yet), and the protein pill bumps and counts up each
// time. Add puts it in your order. Still with Reduce Motion.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { lineTotals, type OutPick } from '@core/eatingOut.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function PickCard({
  pick,
  index,
  added,
  powerUps,
  showCalories,
  onToggle,
  onPowerUp,
}: {
  pick: OutPick;
  index: number;
  added: boolean;
  powerUps: readonly string[];
  showCalories: boolean;
  onToggle: () => void;
  onPowerUp: (key: string) => void;
}) {
  const reduceMotion = useReduceMotion();
  const totals = lineTotals({ pick, powerUps });
  const [bump] = useState(() => new Animated.Value(1));
  const last = useRef(totals.proteinG);
  useEffect(() => {
    if (totals.proteinG === last.current) return;
    const grew = totals.proteinG > last.current;
    last.current = totals.proteinG;
    if (reduceMotion || !grew) return;
    bump.setValue(1.25);
    const spring = Animated.spring(bump, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [totals.proteinG, bump, reduceMotion]);

  const best = index === 0;
  return (
    <View style={[styles.card, best && styles.cardBest, added && styles.cardAdded]} testID={`out-pick-${index}`}>
      {best ? (
        <View style={styles.bestTag} testID={`out-pick-${index}-best`}>
          <Icon name="trophy" tint={color.gold} small />
          <AppText variant="caption" weight="semibold" tone="gold">
            {copy.eatingOut.best}
          </AppText>
        </View>
      ) : null}
      <View style={styles.top}>
        <View style={styles.text}>
          <View style={styles.nameRow}>
            {!best ? (
              <AppText variant="small" weight="semibold" tone="secondary">
                {copy.eatingOut.rank(index + 1)}
              </AppText>
            ) : null}
            <AppText variant={best ? 'title' : 'bodyLarge'} weight="semibold" style={styles.flex} testID={`out-pick-${index}-name`}>
              {pick.name}
            </AppText>
          </View>
          <AppText variant="small" tone="secondary">
            {showCalories ? `${pick.portion}  ${copy.eatingOut.calories(totals.calories)}` : pick.portion}
          </AppText>
        </View>
        <Animated.View style={{ transform: [{ scale: bump }] }}>
          <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pill}>
            <RollingNumber value={totals.proteinG} format={(n) => copy.eatingOut.protein(n)} variant="small" weight="semibold" tone="onPrimary" testID={`out-pick-${index}-protein`} />
          </LinearGradient>
        </Animated.View>
      </View>
      <AppText variant="small" tone="secondary">
        {pick.why}
      </AppText>
      {pick.powerUps.length > 0 ? (
        <View style={styles.ups}>
          {pick.powerUps.map((u, j) => {
            const on = powerUps.includes(u.key);
            return (
              <Pressable
                key={u.key}
                testID={`out-pick-${index}-up-${j}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={copy.eatingOut.powerUp(u.name, u.proteinG)}
                onPress={() => onPowerUp(u.key)}
                hitSlop={size.hitSlop}
                style={({ pressed }) => [styles.up, on && styles.upOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <Icon name={on ? 'checkmark' : 'add'} tint={on ? color.onPrimary : color.protein} small />
                <AppText variant="small" weight="semibold" tone={on ? 'onPrimary' : 'protein'}>
                  {copy.eatingOut.powerUp(u.name, u.proteinG)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <Pressable
        testID={`out-pick-${index}-add`}
        accessibilityRole="button"
        accessibilityState={{ selected: added }}
        accessibilityLabel={added ? copy.eatingOut.removeLabel(pick.name) : copy.eatingOut.addLabel(pick.name)}
        onPress={onToggle}
        style={({ pressed }) => [styles.add, added && styles.addOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name={added ? 'checkmark-circle' : 'add-circle'} tint={added ? color.onPrimary : color.accent} />
        <AppText weight="semibold" tone={added ? 'onPrimary' : 'accent'}>
          {added ? copy.eatingOut.added : copy.eatingOut.add}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  cardBest: { borderColor: color.goldSoft, backgroundColor: color.surfaceRaised },
  cardAdded: { borderColor: color.protein },
  bestTag: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  pill: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  ups: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  up: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
  },
  upOn: { backgroundColor: color.chosen },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
  },
  addOn: { backgroundColor: color.chosen, borderColor: color.chosen },
}));
