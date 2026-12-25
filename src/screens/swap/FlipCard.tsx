// Craving Flip's one big card. Face up first it's the craving itself; then it
// turns over to a better version of it, and it turns again for the next one.
// Each side: its picture (the photo they took of it, or its drawing with what
// goes in it around it), what it's called, what stays the same, and the protein
// counting up from what the craving has. While Claude is thinking of flips, the
// craving rocks.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import type { SwapOption, SwapOriginal } from '@core/aiSchemas.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { DishPanel } from '@/components/DishPanel.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy, formatGrams } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { tasteOf } from '@/swap/taste.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

export type FlipTag = 'protein' | 'fiber' | null;

/** The dish's own drawing, or the craving's when nothing in its name says what it looks like. */
export function flipArt(name: string, craving: FoodArtName): FoodArtName {
  const own = foodArtFor(name);
  // A drumstick or a steak stands for the meat itself, so it never stands in for something else.
  return own === 'plate' && craving !== 'drumstick' && craving !== 'steak' ? craving : own;
}

/** The side they start from. `line` is what it is, once that's known. */
export function CravingSide({ art, name, line }: { art: FoodArtName; name: string; line: string | null }) {
  const reduceMotion = useReduceMotion();
  const [rock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const to = (toValue: number, beats: number) => Animated.timing(rock, { toValue, duration: duration.flipWobble * beats, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const rocking = Animated.loop(Animated.sequence([Animated.delay(duration.flipWobble * 2), to(1, 1), to(-1, 2), to(0, 1)]));
    rocking.start();
    return () => rocking.stop();
  }, [rock, reduceMotion]);
  return (
    <View style={styles.face} testID="flip-shuffle" accessibilityLiveRegion="polite" accessible accessibilityLabel={copy.swap.flipping(name)}>
      <View style={[styles.panel, { backgroundColor: tileFor(art) }]}>
        <Animated.View style={{ transform: [{ rotate: rock.interpolate({ inputRange: [-1, 1], outputRange: [`-${size.flipWobble}deg`, `${size.flipWobble}deg`] }) }] }}>
          <FoodArt name={art} width={size.dinnerArt} />
        </Animated.View>
      </View>
      <View style={styles.words}>
        <AppText variant="small" weight="semibold" tone="accent">
          {copy.swap.yourCraving}
        </AppText>
        <AppText variant="title" weight="bold">
          {name}
        </AppText>
        {line ? <AppText tone="secondary">{line}</AppText> : null}
      </View>
    </View>
  );
}

/** Protein as a bar: what the craving has, then the rest growing in gold. */
function ProteinBar({ from, to, most }: { from: number; to: number; most: number }) {
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      grow.setValue(1);
      return;
    }
    const up = Animated.timing(grow, { toValue: 1, duration: duration.flipBar, delay: duration.flipHalf, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    up.start();
    return () => up.stop();
  }, [grow, reduceMotion]);
  const share = (g: number) => Math.max(0, Math.min(1, g / Math.max(most, 1)));
  const pct = (g: number) => `${Math.round(share(g) * 100)}%` as const;
  const start = to > 0 ? Math.min(1, Math.max(0, from / to)) : 1;
  return (
    <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.fill, { width: pct(to), transform: [{ scaleX: grow.interpolate({ inputRange: [0, 1], outputRange: [start, 1] }) }] }]}>
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gold} />
      </Animated.View>
      <View style={[styles.base, { width: pct(from) }]} />
    </View>
  );
}

export function FlipSide({
  option,
  art,
  ingredients,
  original,
  most,
  tag,
  made,
  showCalories,
  testID,
}: {
  option: SwapOption;
  art: FoodArtName;
  /** What goes in it, when its recipe is here already. */
  ingredients?: readonly string[];
  original: SwapOriginal;
  /** The most protein of any of its flips: a full bar. */
  most: number;
  tag: FlipTag;
  /** Built-in flips only: whether it's in the collection (null says nothing). */
  made: boolean | null;
  showCalories: boolean;
  testID: string;
}) {
  const taste = tasteOf(option.gain_line);
  const more = option.protein_g > original.protein_g;
  const facts = [...(showCalories ? [copy.swap.caloriesChip(option.calories)] : []), ...(option.fiber_g > 0 ? [copy.swap.fiberChip(option.fiber_g)] : [])];
  return (
    <View style={styles.face} testID={testID} accessibilityLiveRegion="polite">
      <View>
        <DishPanel testID="flip-picture" delayMs={duration.flipHalf} name={option.name} art={art} ingredients={ingredients} />
        <View style={styles.badges} pointerEvents="none">
          {tag ? (
            <View style={styles.badge}>
              <Icon name={tag === 'protein' ? 'trophy' : 'leaf'} tint={color.accent} small />
              <AppText variant="caption" weight="semibold" tone="accent">
                {tag === 'protein' ? copy.swap.mostProtein : copy.swap.mostFiber}
              </AppText>
            </View>
          ) : null}
          <View style={styles.flex} />
          {made ? (
            <View style={styles.badge} testID={`${testID}-made`}>
              <Icon name="checkmark-circle" tint={color.accent} small />
              <AppText variant="caption" weight="semibold" tone="accent">
                {copy.swap.madePill}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.words}>
        <AppText variant="title" weight="bold" accessibilityRole="header" testID="flip-name">
          {option.name}
        </AppText>
        {taste ? <AppText tone="secondary">{taste}</AppText> : null}
      </View>
      <View style={styles.numbers}>
        <View style={styles.protein} accessible accessibilityLabel={`${formatGrams(option.protein_g)} ${more ? copy.swap.upFrom(original.protein_g) : copy.swap.protein}`}>
          <RollingNumber variant="headline" weight="bold" value={option.protein_g} from={more ? original.protein_g : option.protein_g} format={formatGrams} durationMs={duration.flipBar} delayMs={duration.flipHalf} testID="flip-protein" />
          <AppText weight="semibold" tone="secondary" style={styles.proteinWords}>
            {more ? copy.swap.upFrom(original.protein_g) : copy.swap.protein}
          </AppText>
        </View>
        <ProteinBar from={Math.min(original.protein_g, option.protein_g)} to={option.protein_g} most={most} />
        {facts.length > 0 ? (
          <AppText variant="small" tone="secondary" testID="flip-facts">
            {facts.join(', ')}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  face: { gap: spacing.md },
  words: { gap: spacing.xxs },
  panel: { height: size.photoCard, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badges: { position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  numbers: { gap: spacing.sm },
  protein: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.sm },
  proteinWords: { flexShrink: 1 },
  track: { height: size.boostBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill, overflow: 'hidden', transformOrigin: 'left' },
  gold: { flex: 1 },
  base: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill, backgroundColor: color.onPrimarySoft },
}));
