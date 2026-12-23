// The "+" menu: every way to log. Talk to log (Stage 34) leads, as a wide card,
// with Eating out (Stage 36) as a row under it, then six quiet tiles that settle
// in one after another (all at once with Reduce Motion). Tap outside or Close
// to leave.

import { type Href, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

import { SayHero } from '@/screens/voice/SayHero.tsx';

import { quickAddStore } from './quickAdd.ts';

interface Choice {
  key: string;
  label: string;
  icon: IconName;
  href: Href;
}

const CHOICES: Choice[] = [
  { key: 'photo', label: copy.quickAdd.photo, icon: 'camera-outline', href: '/log' },
  { key: 'search', label: copy.quickAdd.search, icon: 'search-outline', href: { pathname: '/log', params: { mode: 'search' } } },
  { key: 'barcode', label: copy.quickAdd.barcode, icon: 'barcode-outline', href: { pathname: '/log', params: { mode: 'barcode' } } },
  { key: 'type', label: copy.quickAdd.type, icon: 'create-outline', href: { pathname: '/log', params: { mode: 'type' } } },
  { key: 'workout', label: copy.quickAdd.workout, icon: 'flame-outline', href: '/workout' },
  { key: 'swap', label: copy.quickAdd.swap, icon: 'swap-horizontal-outline', href: '/swap' },
];

function Tile({ choice, index }: { choice: Choice; index: number }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const spring = Animated.spring(pop, { toValue: 1, delay: index * duration.quickStagger, friction: 9, tension: 120, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [pop, index, reduceMotion]);
  return (
    <Animated.View
      style={[styles.tileWrap, { opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [spacing.sm, 0] }) }] }]}
    >
      <Pressable
        testID={`quick-${choice.key}`}
        accessibilityRole="button"
        accessibilityLabel={choice.label}
        onPress={() => {
          playHaptic('select');
          quickAddStore.set(false);
          router.push(choice.href);
        }}
        style={({ pressed }) => [styles.tile, pressed ? styles.tilePressed : null]}
      >
        <Icon name={choice.icon} tint={color.text} />
        <AppText variant="small" weight="semibold" align="center">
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
        <View style={styles.grabber} />
        <AppText variant="title" weight="bold" accessibilityRole="header">
          {copy.quickAdd.title}
        </AppText>
        <LinkGroup>
          <SayHero
            testID="quick-say"
            title={copy.quickAdd.say}
            hint={copy.quickAdd.sayHint}
            onPress={() => {
              quickAddStore.set(false);
              router.push('/say');
            }}
          />
          <LinkRow
            testID="quick-out"
            title={copy.eatingOut.quickTitle}
            line={copy.eatingOut.quickHint}
            icon="restaurant-outline"
            iconTone="protein"
            onPress={() => {
              quickAddStore.set(false);
              router.push({ pathname: '/out', params: { from: 'quick' } });
            }}
          />
        </LinkGroup>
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

const styles = sheet(() => ({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: color.dim, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: size.sheetMaxWidth,
    alignSelf: 'center',
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: size.hairline,
    borderBottomWidth: 0,
    borderColor: color.borderStrong,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: size.tabBar + spacing.lg,
    gap: spacing.lg,
  },
  grabber: { alignSelf: 'center', width: size.iconTile, height: size.pageDot / 2, borderRadius: radius.pill, backgroundColor: color.borderStrong, marginBottom: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  tileWrap: { width: '32%' },
  tile: {
    minHeight: size.quickTile,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  tilePressed: { backgroundColor: color.surfaceHigh },
}));
