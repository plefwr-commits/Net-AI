// One food heard in Talk to log: its protein in a glowing badge, its amount
// with − and +, and an x to drop it. Cards pop in one after another (just
// appear with Reduce Motion).

import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy, formatServings } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { scaledPortion } from '@/voice/voiceAmount.ts';
import { stepServings, VOICE_STEPS, type VoiceItem } from '@/voice/voiceRead.ts';

function Pop({ index, children }: { index: number; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const spring = Animated.spring(pop, { toValue: 1, delay: index * duration.voiceCardStagger, friction: 6, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [pop, index, reduceMotion]);
  return (
    <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>{children}</Animated.View>
  );
}

function StepButton({ icon, label, disabled, onPress, testID }: { icon: 'remove' | 'add'; label: string; disabled: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={size.hitSlop}
      onPress={() => {
        playHaptic('tick');
        onPress();
      }}
      style={({ pressed }) => [styles.step, { opacity: disabled ? opacity.muted : pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name={icon} tint={color.text} small />
    </Pressable>
  );
}

export function VoiceItemCard({
  item,
  index,
  showCalories,
  onServings,
  onRemove,
}: {
  item: VoiceItem;
  index: number;
  showCalories: boolean;
  onServings: (servings: number) => void;
  onRemove: () => void;
}) {
  const protein = Math.round(item.proteinGPerServing * item.servings);
  // Stage 45: with numbers off, the badge counts the food instead of its grams.
  const numbersOff = useNumbersOff();
  const calories = Math.round(item.caloriesPerServing * item.servings);
  const scaled = item.servings === 1 ? null : scaledPortion(item.portion, item.servings);
  const amount =
    item.servings === 1 ? item.portion : scaled ? copy.voice.scaledAmount(scaled.count, scaled.unit) : copy.voice.amount(formatServings(item.servings), item.portion);
  return (
    <Pop index={index}>
      <View style={styles.card} testID={`voice-item-${index}`}>
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge}>
          <AppText variant="small" weight="semibold" tone="onPrimary" testID={`voice-item-${index}-protein`}>
            {numbersOff ? String(index + 1) : copy.voice.proteinPlus(protein)}
          </AppText>
        </LinearGradient>
        <View style={styles.body}>
          <View style={styles.top}>
            <AppText weight="semibold" numberOfLines={2} style={styles.name}>
              {item.name}
            </AppText>
            <Pressable testID={`voice-item-${index}-remove`} accessibilityRole="button" accessibilityLabel={copy.voice.remove(item.name)} hitSlop={size.hitSlop} onPress={onRemove}>
              <Icon name="close" tint={color.textMuted} small />
            </Pressable>
          </View>
          <View style={styles.bottom}>
            <View style={styles.meta}>
              <AppText variant="small" tone="secondary" numberOfLines={1} testID={`voice-item-${index}-amount`}>
                {amount}
              </AppText>
              <View style={styles.tags}>
                {showCalories ? (
                  <AppText variant="caption" tone="secondary">
                    {copy.voice.calories(calories)}
                  </AppText>
                ) : null}
                {item.isEstimate ? (
                  <View style={styles.tag}>
                    <AppText variant="caption" weight="semibold" tone="swap">
                      {copy.voice.estimate}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>
            <View style={styles.stepper}>
              <StepButton
                icon="remove"
                label={copy.voice.less}
                testID={`voice-item-${index}-less`}
                disabled={item.servings <= VOICE_STEPS[0]}
                onPress={() => onServings(stepServings(item.servings, -1))}
              />
              <StepButton
                icon="add"
                label={copy.voice.more}
                testID={`voice-item-${index}-more`}
                disabled={item.servings >= VOICE_STEPS[VOICE_STEPS.length - 1]}
                onPress={() => onServings(stepServings(item.servings, 1))}
              />
            </View>
          </View>
        </View>
      </View>
    </Pop>
  );
}

const styles = sheet(() => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  badge: { width: size.voiceBadge, height: size.voiceBadge, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: spacing.xs },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  name: { flex: 1 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meta: { flex: 1, gap: spacing.xxs },
  tags: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tag: { paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: color.swapSoft },
  stepper: { flexDirection: 'row', gap: spacing.sm },
  step: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
