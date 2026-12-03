// Make it yours (Stage 11): a first name, what matters most, and how you eat.
// Used one per card in Setup and together on Settings' Make it yours screen.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AVOIDS, type Avoid, DIETS, type Diet, FOCUSES, type Focus, NAME_MAX, PRACTICES, type Practice } from '@core/personal.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, fontFamily, fontSize, gradient, radius, size, spacing } from '@/theme/tokens.ts';

export const FOCUS_ICON: Record<Focus, IconName> = {
  energy: 'flash',
  strength: 'barbell',
  health: 'heart',
  confidence: 'sparkles',
  performance: 'trophy',
};

export function NameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <TextInput
      testID="name-input"
      value={value}
      onChangeText={onChange}
      placeholder={copy.personal.namePlaceholder}
      placeholderTextColor={color.textMuted}
      selectionColor={color.accent}
      cursorColor={color.accent}
      maxLength={NAME_MAX}
      autoCapitalize="words"
      autoComplete="given-name"
      textContentType="givenName"
      returnKeyType="done"
      accessibilityLabel={copy.personal.nameLabel}
      style={styles.name}
    />
  );
}

export function FocusField({ value, onChange }: { value: Focus | null; onChange: (focus: Focus) => void }) {
  return (
    <View style={styles.group}>
      {FOCUSES.map((f) => (
        <OptionCard
          key={f}
          testID={`focus-${f}`}
          icon={FOCUS_ICON[f]}
          title={copy.personal.focus[f].label}
          detail={copy.personal.focus[f].detail}
          selected={value === f}
          onPress={() => onChange(f)}
        />
      ))}
    </View>
  );
}

export const DIET_ICON: Record<Diet, IconName> = { any: 'restaurant', pescatarian: 'fish', vegetarian: 'leaf', vegan: 'flower' };
export const PRACTICE_ICON: Record<Practice, IconName> = {
  kosher: 'star',
  halal: 'moon',
  keto: 'flame',
  low_carb: 'trending-down',
  paleo: 'bonfire',
  mediterranean: 'sunny',
  no_pork: 'close-circle',
  no_beef: 'close-circle',
  no_red_meat: 'close-circle',
};

/** A chip that pops when it turns on (Stage 24). */
function PopChip({ testID, label, icon, on, onPress }: { testID: string; label: string; icon?: IconName; on: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on || reduceMotion) return;
    scale.setValue(0.82);
    const anim = Animated.spring(scale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [on, scale, reduceMotion]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        testID={testID}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        aria-checked={on}
        onPress={() => {
          playHaptic(on ? 'select' : 'tick');
          onPress();
        }}
        style={[styles.chip, on && styles.chipOn]}
      >
        {on ? <Icon name="checkmark-circle" tint={color.accent} small /> : icon ? <Icon name={icon} tint={color.textMuted} small /> : null}
        <AppText variant="small" weight={on ? 'extrabold' : 'medium'} tone={on ? 'default' : 'muted'}>
          {label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

/** A big diet card that bounces when picked. */
function DietCard({ diet, on, onPress }: { diet: Diet; on: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on || reduceMotion) return;
    scale.setValue(0.9);
    const anim = Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [on, scale, reduceMotion]);
  return (
    <Animated.View style={[styles.dietWrap, { transform: [{ scale }] }]}>
      <Pressable
        testID={`diet-${diet}`}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        aria-checked={on}
        onPress={() => {
          playHaptic('select');
          onPress();
        }}
        style={[styles.diet, on && styles.dietOn]}
      >
        {on ? (
          <LinearGradient colors={gradient.energy} style={styles.dietIcon}>
            <Icon name={DIET_ICON[diet]} tint={color.onPrimary} />
          </LinearGradient>
        ) : (
          <View style={[styles.dietIcon, styles.dietIconOff]}>
            <Icon name={DIET_ICON[diet]} tint={color.textMuted} />
          </View>
        )}
        <AppText weight={on ? 'extrabold' : 'bold'} tone={on ? 'default' : 'muted'}>
          {copy.personal.diets[diet]}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

export function EatingField({
  diet,
  avoid,
  practices,
  onDiet,
  onAvoid,
  onPractices,
}: {
  diet: Diet;
  avoid: readonly Avoid[];
  practices: readonly Practice[];
  onDiet: (diet: Diet) => void;
  onAvoid: (avoid: Avoid[]) => void;
  onPractices: (practices: Practice[]) => void;
}) {
  const picks = [
    ...(diet === 'any' ? [] : [copy.personal.diets[diet].toLowerCase()]),
    ...practices.map((p) => copy.personal.practices[p].toLowerCase()),
    ...avoid.map((a) => copy.personal.noFood(copy.personal.avoids[a].toLowerCase())),
  ];
  return (
    <View style={styles.group}>
      <AppText variant="small" weight="semibold">
        {copy.personal.dietLabel}
      </AppText>
      <View style={styles.diets} testID="diet" accessibilityRole="radiogroup">
        {DIETS.map((d) => (
          <DietCard key={d} diet={d} on={diet === d} onPress={() => onDiet(d)} />
        ))}
      </View>
      <AppText variant="small" weight="semibold">
        {copy.personal.practiceLabel}
      </AppText>
      <View style={styles.chips}>
        {PRACTICES.map((p) => {
          const on = practices.includes(p);
          return (
            <PopChip
              key={p}
              testID={`practice-${p}`}
              label={copy.personal.practices[p]}
              icon={PRACTICE_ICON[p]}
              on={on}
              onPress={() => onPractices(on ? practices.filter((x) => x !== p) : PRACTICES.filter((x) => x === p || practices.includes(x)))}
            />
          );
        })}
      </View>
      <AppText variant="small" weight="semibold">
        {copy.personal.avoidLabel}
      </AppText>
      <View style={styles.chips}>
        {AVOIDS.map((a) => {
          const on = avoid.includes(a);
          return (
            <PopChip
              key={a}
              testID={`avoid-${a}`}
              label={copy.personal.avoids[a]}
              on={on}
              onPress={() => onAvoid(on ? avoid.filter((x) => x !== a) : AVOIDS.filter((x) => x === a || avoid.includes(x)))}
            />
          );
        })}
      </View>
      {picks.length > 0 ? (
        <View style={styles.menu} testID="eating-summary">
          <Icon name="sparkles" tint={color.accent} small />
          <AppText variant="small" weight="bold" tone="accent" style={styles.flex}>
            {copy.personal.menuMatches(picks.join(copy.personal.listComma))}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  name: {
    minHeight: size.buttonHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.title,
    fontFamily: fontFamily.extrabold,
    paddingHorizontal: spacing.lg,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  flex: { flex: 1 },
  diets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dietWrap: { width: '48%', flexGrow: 1 },
  diet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.buttonHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.sm,
  },
  dietOn: { borderColor: color.accent, backgroundColor: color.accentSoft },
  dietIcon: { width: size.chefStepOrb, height: size.chefStepOrb, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dietIconOff: { backgroundColor: color.surfaceRaised },
  menu: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.md, backgroundColor: color.accentSoft, padding: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
  },
  chipOn: { borderColor: color.accent, backgroundColor: color.accentSoft },
});
