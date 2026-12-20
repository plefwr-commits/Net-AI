// One flip card (Stage 12). Cards flip over one at a time with a tick each;
// with Reduce Motion they are simply there. Name, the gain line, a protein
// boost bar from the craving's protein to the flip's, then the numbers. The
// card with the most protein (or fiber) wears a tag.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import type { SwapOption } from '@core/aiSchemas.ts';

import { AppText } from '@/components/AppText.tsx';
import { FoodImage } from '@/components/FoodImage.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const FACE_DOWN = '90deg';
const FACE_UP = '0deg';

export type CardTag = 'protein' | 'fiber' | null;

export function SwapCard({
  option,
  position,
  testID,
  tag = null,
  made = null,
  emoji = null,
  baseProtein = null,
  topProtein,
  onPress,
}: {
  option: SwapOption;
  /** Where the card sits (0 is first): its number and when it flips. */
  position: number;
  testID: string;
  tag?: CardTag;
  /** Stage 13, built-in flips only: whether this flip is already in the collection (null hides the pill). */
  made?: boolean | null;
  /** Stage 16: the craving's emoji, for the picture's placeholder art. */
  emoji?: string | null;
  /** The craving's own protein, for the boost bar; null hides the bar. */
  baseProtein?: number | null;
  /** The most protein on screen, which fills the bar. */
  topProtein: number;
  onPress: () => void;
}) {
  const reduceMotion = useReduceMotion();
  // With Reduce Motion the card is face up from its first frame.
  const [flip] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      flip.setValue(1);
      return;
    }
    const animation = Animated.timing(flip, {
      toValue: 1,
      duration: duration.cardFlip,
      delay: position * duration.cardFlipStagger,
      easing: Easing.out(Easing.back(1.4)),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) playHaptic('cardFlip');
    });
    return () => animation.stop();
  }, [flip, position, reduceMotion]);

  const rotateY = flip.interpolate({ inputRange: [0, 1], outputRange: [FACE_DOWN, FACE_UP] });
  const fade = flip.interpolate({ inputRange: [0, 0.4, 1], outputRange: [opacity.none, opacity.full, opacity.full] });
  const pct = (g: number) => `${Math.round(Math.max(0, Math.min(1, g / Math.max(topProtein, 1))) * 100)}%` as const;
  const gain = baseProtein === null ? 0 : option.protein_g - baseProtein;

  return (
    <Animated.View style={{ opacity: fade, transform: [{ perspective: size.flipPerspective }, { rotateY }] }}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityHint={copy.swap.pickOne}
        onPress={onPress}
        style={({ pressed }) => [styles.card, tag ? styles.tagged : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <FoodImage name={option.name} emoji={emoji} height={size.foodImageCard} tone="swap" testID={`${testID}-picture`} />
        {tag || made !== null ? (
          <View style={styles.badges}>
            {tag ? (
              <LinearGradient
                colors={tag === 'protein' ? gradient.protein : gradient.swap}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.tag}
              >
                <Icon name={tag === 'protein' ? 'trophy' : 'leaf'} tint={color.onPrimary} />
                <AppText variant="caption" weight="semibold" tone="onPrimary">
                  {tag === 'protein' ? copy.swap.mostProtein : copy.swap.mostFiber}
                </AppText>
              </LinearGradient>
            ) : null}
            {made !== null ? (
              <View style={[styles.pill, made ? styles.madePill : styles.newPill]} testID={`${testID}-${made ? 'made' : 'new'}`}>
                <Icon name={made ? 'checkmark-circle' : 'sparkles'} tint={made ? color.accent : color.gold} />
                <AppText variant="caption" weight="semibold" tone={made ? 'accent' : 'gold'}>
                  {made ? copy.swap.madePill : copy.swap.newPill}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}
        <View style={styles.top}>
          <LinearGradient colors={gradient.swap} style={styles.number}>
            <AppText variant="small" weight="semibold" tone="onPrimary">
              {String(position + 1)}
            </AppText>
          </LinearGradient>
          <AppText variant="bodyLarge" weight="semibold" style={styles.name}>
            {option.name}
          </AppText>
          <Icon name="chevron-forward" tint={color.swap} />
        </View>
        <AppText variant="body" weight="semibold" tone="swap">
          {option.gain_line}
        </AppText>
        {baseProtein !== null && gain > 0 ? (
          <View style={styles.boost} accessibilityLabel={copy.swap.boost(baseProtein, option.protein_g)}>
            <View style={styles.track}>
              <LinearGradient
                colors={gradient.protein}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.fill, { width: pct(option.protein_g) }]}
              />
              <View style={[styles.base, { width: pct(baseProtein) }]} />
            </View>
            <AppText variant="caption" weight="semibold" tone="protein">
              {copy.swap.boost(baseProtein, option.protein_g)}
            </AppText>
          </View>
        ) : null}
        <View style={styles.chips}>
          <View style={[styles.chip, { backgroundColor: color.proteinSoft }]}>
            <AppText variant="small" weight="semibold" tone="protein">
              {copy.swap.proteinChip(option.protein_g)}
            </AppText>
          </View>
          <View style={[styles.chip, { backgroundColor: color.accentSoft }]}>
            <AppText variant="small" weight="semibold">
              {copy.swap.caloriesChip(option.calories)}
            </AppText>
          </View>
          {option.fiber_g > 0 ? (
            <View style={[styles.chip, { backgroundColor: color.swapSoft }]}>
              <AppText variant="small" weight="semibold">
                {copy.swap.fiberChip(option.fiber_g)}
              </AppText>
            </View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.swapSoft,
    backgroundColor: color.surface,
    padding: spacing.lg,
    gap: spacing.sm,
    overflow: 'hidden',
  },
  tagged: { borderColor: color.swap },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  madePill: { backgroundColor: color.accentSoft },
  newPill: { backgroundColor: color.goldSoft },
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1 },
  number: {
    width: size.iconLg,
    height: size.iconLg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boost: { gap: spacing.xs },
  track: { height: size.boostBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill },
  base: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill, backgroundColor: color.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
});
