// "Craving flipped!" (Stage 12): the payoff after logging a flip. Confetti,
// the craving's drawing turning into a check, a +25 XP pill that pops, the
// protein it added and which flip number this is. It heads home on its own
// after a moment, or on a tap. With Reduce Motion: no confetti, no pop.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import type { FoodArtName } from '@/art/foodArt.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export interface FlipCollected {
  /** The craving as it reads mid-sentence ("pizza"), and as a title ("Pizza"). */
  craving: string;
  label: string;
  made: number;
  total: number;
  /** First time this flip was made. */
  isNew: boolean;
}

export function FlipDone({
  art,
  name,
  xp,
  proteinGain,
  flipNumber,
  collection = null,
  onHome,
}: {
  art: FoodArtName;
  name: string;
  xp: number;
  proteinGain: number;
  /** Which flip this is, counting every flip so far; null when not known yet. */
  flipNumber: number | null;
  /** Stage 13, built-in flips only: where this flip leaves the craving's collection. */
  collection?: FlipCollected | null;
  onHome: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, delay: duration.stagger, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [pop, reduceMotion]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });

  return (
    <Screen center scroll={false} footer={<TextLink testID="flip-home" label={copy.swap.doneHome} onPress={onHome} />}>
      <View style={styles.wrap} testID="flip-done" accessibilityLiveRegion="polite">
        <Confetti />
        <View style={styles.swapRow}>
          <View style={styles.from}>
            <FoodArt name={art} />
          </View>
          <Icon name="arrow-forward" tint={color.swap} big />
          <LinearGradient colors={gradient.swap} style={styles.to}>
            <Icon name="checkmark" tint={color.onPrimary} big />
          </LinearGradient>
        </View>
        <AppText variant="headline" weight="bold" align="center" accessibilityRole="header">
          {copy.swap.doneTitle}
        </AppText>
        <AppText variant="bodyLarge" weight="semibold" align="center">
          {name}
        </AppText>
        <Animated.View style={{ transform: [{ scale }], opacity: pop }}>
          <LinearGradient colors={gradient.flame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.xp}>
            <Icon name="flash" tint={color.onPrimary} />
            <AppText variant="title" weight="bold" tone="onPrimary" testID="flip-xp">
              {copy.swap.doneXp(xp)}
            </AppText>
          </LinearGradient>
        </Animated.View>
        {proteinGain > 0 ? (
          <AppText weight="semibold" tone="protein" align="center">
            {copy.swap.doneProtein(proteinGain)}
          </AppText>
        ) : null}
        {collection && collection.isNew && collection.made === collection.total ? (
          <View style={styles.mastered} testID="flip-mastered">
            <Confetti delayMs={duration.confettiEncore} />
            <View style={styles.masteredHead}>
              <Icon name="star" tint={color.gold} />
              <AppText variant="title" weight="bold" tone="gold" align="center">
                {copy.swap.mastered(collection.label)}
              </AppText>
            </View>
            <AppText variant="small" tone="secondary" align="center">
              {copy.swap.masteredLine}
            </AppText>
          </View>
        ) : collection ? (
          <AppText weight="semibold" tone={collection.isNew ? 'swap' : 'muted'} align="center" testID="flip-collected">
            {collection.isNew
              ? copy.swap.collectedNew(collection.made, collection.total, collection.craving)
              : copy.swap.collectedAgain(collection.made, collection.total, collection.craving)}
          </AppText>
        ) : null}
        {flipNumber !== null ? (
          <AppText variant="small" tone="secondary" align="center" testID="flip-number">
            {copy.swap.doneCount(flipNumber)}
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = sheet(() => ({
  wrap: { alignItems: 'center', gap: spacing.md },
  swapRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingBottom: spacing.sm },
  from: {
    width: size.versusArt,
    height: size.versusArt,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: opacity.muted,
  },
  to: {
    width: size.versusArt,
    height: size.versusArt,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: color.swap,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  mastered: {
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  masteredHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  xp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
}));
