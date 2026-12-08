// The "+" menu: every way to log, as big glowing tiles that pop in one after
// another (all at once with Reduce Motion). Talk to log (Stage 34) leads, as a
// wide card, with Eating out (Stage 36) under it. Tap outside or Close to leave.

import { type Href, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { SayHero } from '@/screens/voice/SayHero.tsx';

import { quickAddStore } from './quickAdd.ts';

interface Choice {
  key: string;
  label: string;
  icon: IconName;
  tint: string;
  soft: string;
  href: Href;
}

const CHOICES: Choice[] = [
  { key: 'photo', label: copy.quickAdd.photo, icon: 'camera', tint: color.accent, soft: color.accentSoft, href: '/log' },
  { key: 'search', label: copy.quickAdd.search, icon: 'search', tint: color.accent, soft: color.accentSoft, href: { pathname: '/log', params: { mode: 'search' } } },
  { key: 'barcode', label: copy.quickAdd.barcode, icon: 'barcode-outline', tint: color.accent, soft: color.accentSoft, href: { pathname: '/log', params: { mode: 'barcode' } } },
  { key: 'type', label: copy.quickAdd.type, icon: 'create-outline', tint: color.accent, soft: color.accentSoft, href: { pathname: '/log', params: { mode: 'type' } } },
  { key: 'workout', label: copy.quickAdd.workout, icon: 'flame', tint: color.workout, soft: color.workoutSoft, href: '/workout' },
  { key: 'swap', label: copy.quickAdd.swap, icon: 'swap-horizontal', tint: color.swap, soft: color.swapSoft, href: '/swap' },
];

function Tile({ choice, index }: { choice: Choice; index: number }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const spring = Animated.spring(pop, { toValue: 1, delay: index * duration.quickStagger, friction: 6, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [pop, index, reduceMotion]);
  return (
    <Animated.View style={[styles.tileWrap, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
      <Pressable
        testID={`quick-${choice.key}`}
        accessibilityRole="button"
        accessibilityLabel={choice.label}
        onPress={() => {
          playHaptic('select');
          quickAddStore.set(false);
          router.push(choice.href);
        }}
        style={({ pressed }) => [styles.tile, { borderColor: choice.soft, opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <View style={[styles.tileIcon, { backgroundColor: choice.soft }]}>
          <Icon name={choice.icon} tint={choice.tint} big />
        </View>
        <AppText variant="small" weight="extrabold" align="center">
          {choice.label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

export function QuickAddSheet() {
  return (
    <View style={styles.scrim} testID="quick-add">
      <Pressable style={StyleSheet.absoluteFill} onPress={() => quickAddStore.set(false)} accessibilityLabel={copy.quickAdd.close} />
      <View style={styles.sheet}>
        <AppText variant="title" weight="extrabold" accessibilityRole="header">
          {copy.quickAdd.title}
        </AppText>
        <SayHero
          testID="quick-say"
          title={copy.quickAdd.say}
          hint={copy.quickAdd.sayHint}
          onPress={() => {
            quickAddStore.set(false);
            router.push('/say');
          }}
        />
        <SayHero
          testID="quick-out"
          title={copy.eatingOut.quickTitle}
          hint={copy.eatingOut.quickHint}
          icon="restaurant"
          colors={gradient.protein}
          edge={color.protein}
          glow={color.proteinSoft}
          onPress={() => {
            quickAddStore.set(false);
            router.push({ pathname: '/out', params: { from: 'quick' } });
          }}
        />
        <View style={styles.grid}>
          {CHOICES.map((c, i) => (
            <Tile key={c.key} choice={c} index={i} />
          ))}
        </View>
        <TextLink label={copy.quickAdd.close} onPress={() => quickAddStore.set(false)} testID="quick-close" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: color.scrim, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: size.sheetMaxWidth,
    alignSelf: 'center',
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.xl,
    paddingBottom: size.tabBar + spacing.xl,
    gap: spacing.lg,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md },
  tileWrap: { width: '30%' },
  tile: {
    minHeight: size.quickTile,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
  },
  tileIcon: { width: size.levelBadge, height: size.levelBadge, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
