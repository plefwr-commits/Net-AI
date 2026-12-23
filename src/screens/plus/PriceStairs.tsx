// Stage 50: the Plus price staircase. Six steps growing lighter from bronze (month 1)
// to pearl (month 6 and on), each with its price on top. The steps rise one
// after another, a "You" token sits on someone's step, and the step they've
// claimed or can claim next glows. Tap a step to see its price in a line.
// With Reduce Motion everything is simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { PLUS_STEPS, PLUS_TOP_STEP, type PlusStep } from '@core/plus.ts';

import { AppText } from '@/components/AppText.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const p = copy.plus;

/** How tall a step is: month 1 tallest, the floor shortest. */
export function stairHeight(step: PlusStep): number {
  return size.plusStairTall - ((size.plusStairTall - size.plusStairShort) * (step - 1)) / (PLUS_TOP_STEP - 1);
}

export function monthLabel(step: PlusStep): string {
  return step === PLUS_TOP_STEP ? p.monthTinyFloor(step) : p.monthTiny(step);
}

function Bar({ step, delayMs }: { step: PlusStep; delayMs: number }) {
  const reduceMotion = useReduceMotion();
  const target = stairHeight(step);
  const [height] = useState(() => new Animated.Value(reduceMotion ? target : 0));
  useEffect(() => {
    if (reduceMotion) {
      height.setValue(target);
      return;
    }
    const anim = Animated.spring(height, { toValue: target, delay: delayMs, useNativeDriver: false, friction: 6, tension: 60 });
    anim.start();
    return () => anim.stop();
  }, [height, target, delayMs, reduceMotion]);
  const colors = gradient.plusStairs;
  return (
    <Animated.View style={[styles.bar, { height }]} testID={`plus-stair-bar-${step}`}>
      <LinearGradient colors={[colors[step - 1], colors[Math.min(step, colors.length - 1)]]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      {step === PLUS_TOP_STEP ? (
        <View style={styles.lock}>
          <Icon name="lock-closed" tint={color.onPrimary} small />
        </View>
      ) : null}
    </Animated.View>
  );
}

export function PriceStairs({
  labels,
  you,
  mark = null,
  markTag = p.nextUp,
  selected = null,
  onSelect,
  testID = 'plus-stairs',
}: {
  labels: Readonly<Record<PlusStep, string>>;
  /** Where the "You" token sits, or null. */
  you: PlusStep | null;
  /** A step to glow (the next one, or one they claimed), with its tag. */
  mark?: PlusStep | null;
  markTag?: string;
  selected?: PlusStep | null;
  onSelect?: (step: PlusStep) => void;
  testID?: string;
}) {
  return (
    <View style={styles.wrap} testID={testID}>
      {PLUS_STEPS.map((step, i) => {
        const isYou = you === step;
        const isMark = mark === step && !isYou;
        const isSelected = selected === step;
        return (
          <Pressable
            key={step}
            testID={`plus-stair-${step}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={p.stepLabel(step, labels[step])}
            onPress={onSelect ? () => onSelect(step) : undefined}
            disabled={!onSelect}
            style={({ pressed }) => [styles.column, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <View style={styles.top}>
              {isYou ? (
                <FadeIn key={`you-${step}`}>
                  <LinearGradient colors={gradient.plusBadge} style={styles.token} testID={`plus-you-${step}`}>
                    <Icon name="person" tint={color.onPrimary} small />
                  </LinearGradient>
                </FadeIn>
              ) : isMark ? (
                <View style={styles.markTag} testID={`plus-mark-${step}`}>
                  <AppText variant="caption" weight="semibold" tone="energy" numberOfLines={1} adjustsFontSizeToFit>
                    {markTag}
                  </AppText>
                </View>
              ) : null}
              <AppText
                variant="caption"
                weight="semibold"
                tone={isYou ? 'swap' : isMark ? 'energy' : step === PLUS_TOP_STEP ? 'gold' : 'default'}
                align="center"
                numberOfLines={1}
                adjustsFontSizeToFit
                testID={`plus-stair-price-${step}`}
              >
                {labels[step]}
              </AppText>
            </View>
            <View style={[styles.barFrame, (isYou || isSelected) && styles.barFrameOn, isMark && styles.barFrameMark]}>
              <Bar step={step} delayMs={i * duration.plusStairStagger} />
            </View>
            <AppText variant="caption" weight={isYou ? 'bold' : 'semibold'} tone={isYou ? 'default' : 'muted'} align="center" numberOfLines={1} adjustsFontSizeToFit>
              {monthLabel(step)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  column: { flex: 1, alignItems: 'stretch', gap: spacing.xs },
  top: { alignItems: 'center', gap: spacing.xs },
  token: { width: size.plusToken, height: size.plusToken, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  markTag: { paddingHorizontal: spacing.xs, paddingVertical: spacing.xxs, borderRadius: radius.pill, backgroundColor: color.plusFaint },
  barFrame: {
    borderRadius: radius.sm,
    borderWidth: size.borderWidth,
    borderColor: color.plusStairTrack,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    minHeight: size.plusStairShort,
  },
  barFrameOn: { borderColor: color.text },
  barFrameMark: { borderColor: color.plusClaimed },
  bar: { width: '100%', borderRadius: radius.sm, overflow: 'hidden', alignItems: 'center', paddingTop: spacing.xs },
  lock: { alignItems: 'center' },
}));
