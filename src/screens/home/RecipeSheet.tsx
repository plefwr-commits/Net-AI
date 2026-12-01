// A recipe, cooked step by step (Stage 10): tick the ingredients you have, tap
// each step as you finish it (a haptic tick and a filling bar), and when every
// step is done, confetti and "Chef mode: complete!". "I made it" logs it as one
// serving (an estimate, from the Meal ideas source). Slides up; instant with
// Reduce Motion.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Recipe } from '@core/recipes.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { color, duration, gradient, opacity, radius, size, spacing, withOpacity } from '@/theme/tokens.ts';

export function RecipeSheet({ recipe, onMade, onClose }: { recipe: Recipe; onMade: () => void; onClose: () => void }) {
  const reduceMotion = useReduceMotion();
  const [slide] = useState(() => new Animated.Value(reduceMotion ? 0 : size.sheetSlide));
  const [have, setHave] = useState<ReadonlySet<number>>(new Set());
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  useEffect(() => {
    if (reduceMotion) return;
    const rise = Animated.timing(slide, { toValue: 0, duration: duration.sheetIn, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    rise.start();
    return () => rise.stop();
  }, [slide, reduceMotion]);

  const allDone = done.size === recipe.steps.length;
  const toggle = (set: ReadonlySet<number>, i: number) => {
    const next = new Set(set);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    return next;
  };

  function tickStep(i: number) {
    const next = toggle(done, i);
    setDone(next);
    if (next.size === recipe.steps.length && !allDone) {
      playHaptic('stepDone');
      playSound('quests');
    } else playHaptic('tick');
  }

  return (
    <View style={styles.scrim} testID="recipe-sheet">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={copy.cook.close} />
      <Animated.View style={[styles.sheet, { transform: [{ translateY: slide }] }]}>
        <View style={styles.handle} />
        <ScrollView contentContainerStyle={styles.body}>
          <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <AppText variant="caption" weight="extrabold" style={styles.onHero}>
              {copy.ideas.meals[recipe.meal].toUpperCase()}
            </AppText>
            <AppText variant="headline" weight="extrabold" style={styles.onHero} accessibilityRole="header" testID="recipe-name">
              {recipe.name}
            </AppText>
            <AppText style={styles.onHero}>{recipe.hook}</AppText>
            <View style={styles.chips}>
              <Chip text={copy.cook.protein(recipe.proteinG)} />
              <Chip text={copy.cook.minutes(recipe.minutes)} />
              <Chip text={copy.cook.calories(recipe.calories)} />
            </View>
          </LinearGradient>

          <View style={styles.group}>
            <AppText variant="bodyLarge" weight="extrabold">
              {copy.cook.ingredients}
            </AppText>
            {recipe.ingredients.map((item, i) => (
              <Pressable
                key={item}
                testID={`ingredient-${i}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: have.has(i) }}
                onPress={() => {
                  playHaptic('tick');
                  setHave(toggle(have, i));
                }}
                style={styles.row}
              >
                <Icon name={have.has(i) ? 'checkmark-circle' : 'ellipse-outline'} tint={have.has(i) ? color.accent : color.textMuted} />
                <AppText tone={have.has(i) ? 'muted' : 'default'} style={[styles.flex, have.has(i) && styles.struck]}>
                  {item}
                </AppText>
              </Pressable>
            ))}
          </View>

          <View style={styles.group}>
            <View style={styles.stepsHead}>
              <AppText variant="bodyLarge" weight="extrabold" style={styles.flex}>
                {copy.cook.steps}
              </AppText>
              <AppText variant="small" weight="extrabold" tone="protein" testID="cook-progress">
                {copy.cook.progress(done.size, recipe.steps.length)}
              </AppText>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round((done.size / recipe.steps.length) * 100)}%` }]} />
            </View>
            {recipe.steps.map((step, i) => (
              <Pressable
                key={step}
                testID={`step-${i}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done.has(i) }}
                accessibilityHint={copy.cook.stepHint}
                onPress={() => tickStep(i)}
                style={[styles.step, done.has(i) && styles.stepDone]}
              >
                {done.has(i) ? (
                  <LinearGradient colors={gradient.protein} style={styles.stepNum}>
                    <Icon name="checkmark" tint={color.onPrimary} />
                  </LinearGradient>
                ) : (
                  <View style={[styles.stepNum, styles.stepNumOpen]}>
                    <AppText weight="extrabold" tone="protein">
                      {String(i + 1)}
                    </AppText>
                  </View>
                )}
                <AppText style={styles.flex}>{step}</AppText>
              </Pressable>
            ))}
            {allDone ? (
              <AppText variant="title" weight="extrabold" tone="gold" align="center" testID="cook-done">
                {copy.cook.allDone}
              </AppText>
            ) : null}
          </View>
          <AppText variant="caption" tone="muted" align="center">
            {copy.cook.estimates}
          </AppText>
        </ScrollView>

        <Pressable
          testID="cook-log"
          accessibilityRole="button"
          onPress={() => {
            playHaptic('log');
            onMade();
          }}
          style={({ pressed }) => [styles.made, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.madeFill}>
            <Icon name="restaurant" tint={color.onPrimary} />
            <AppText variant="bodyLarge" weight="extrabold" style={styles.onHero}>
              {copy.cook.made}
            </AppText>
          </LinearGradient>
        </Pressable>
        <TextLink label={copy.cook.close} onPress={onClose} testID="cook-close" />
        {allDone ? (
          <View pointerEvents="none" style={styles.confetti}>
            <Confetti />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

function Chip({ text }: { text: string }) {
  return (
    <View style={styles.chip}>
      <AppText variant="caption" weight="extrabold" style={styles.onHero}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: color.scrim, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: size.sheetMaxWidth,
    maxHeight: '92%',
    alignSelf: 'center',
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  handle: { alignSelf: 'center', width: size.iconLg * 1.5, height: size.pageDot / 2, borderRadius: radius.pill, backgroundColor: color.border },
  body: { gap: spacing.lg, paddingBottom: spacing.md },
  hero: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  onHero: { color: color.onPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, backgroundColor: withOpacity(color.background, opacity.soft) },
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.touchMin },
  struck: { textDecorationLine: 'line-through' },
  flex: { flex: 1 },
  stepsHead: { flexDirection: 'row', alignItems: 'center' },
  track: { height: size.pageDot, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.protein },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  stepDone: { borderColor: color.protein },
  stepNum: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stepNumOpen: { borderWidth: size.borderWidth * 2, borderColor: color.protein },
  made: { borderRadius: radius.pill, overflow: 'hidden' },
  madeFill: { minHeight: size.buttonHeight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.pill },
  confetti: { position: 'absolute', left: '50%', top: '40%' },
});
