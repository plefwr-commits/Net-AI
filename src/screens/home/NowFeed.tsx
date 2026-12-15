// Home's Now feed (Stage 25). A header for the time of day (a sun that rises
// and bobs in the morning, a moon at night), the three cards that matter right
// now popping in one after another, and "More for today", a pill with the
// hidden cards' icons that springs open to show the rest (and closes again).
// Reduce Motion: no bobbing or popping.

import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import type { DayPart, FeedKey } from '@/home/feedOrder.ts';
import { AppText } from '@/components/AppText.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { createStore, useStore } from '@/state/store.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const PART_ICON: Record<DayPart, IconName> = { morning: 'sunny', midday: 'partly-sunny', evening: 'cloudy-night', night: 'moon' };
const PART_COLORS: Record<DayPart, readonly [string, string]> = { morning: gradient.flame, midday: gradient.energy, evening: gradient.swap, night: gradient.flameHot };
export const FEED_ICON: Record<FeedKey, IconName> = {
  wrapped: 'gift',
  season: 'ribbon',
  crew: 'people',
  checkin: 'sunny',
  tonight: 'calendar',
  cook: 'restaurant',
  quests: 'flag',
  garden: 'flower',
  feel: 'pulse',
  fullness: 'restaurant',
  glp1: 'shield-checkmark',
  cycle: 'sync',
  recovery: 'battery-charging',
  muscle: 'barbell',
  noticed: 'bulb',
  power: 'flash',
  day: 'sparkles',
  score: 'heart',
  challenge: 'trophy',
  stats: 'flame',
  plus: 'trending-down',
  firstWeek: 'lock-open',
  comeback: 'arrow-redo',
};

/** Whether "More for today" is open (kept while the app runs). */
export const moreOpenStore = createStore(false);

export function NowFeed({ part, now, more }: { part: DayPart; now: { key: FeedKey; node: ReactNode }[]; more: { key: FeedKey; node: ReactNode }[] }) {
  const reduceMotion = useReduceMotion();
  const open = useStore(moreOpenStore);
  const [bob] = useState(() => new Animated.Value(0));
  const [turn] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: duration.slow * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: duration.slow * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, reduceMotion]);
  useEffect(() => {
    const anim = Animated.spring(turn, { toValue: open ? 1 : 0, friction: 6, tension: 120, useNativeDriver: true });
    if (reduceMotion) turn.setValue(open ? 1 : 0);
    else anim.start();
    return () => anim.stop();
  }, [open, turn, reduceMotion]);

  return (
    <View style={styles.root} testID="now-feed">
      <View style={styles.head}>
        <Animated.View style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -spacing.xs] }) }] }}>
          <LinearGradient colors={PART_COLORS[part]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.partIcon}>
            <Icon name={PART_ICON[part]} tint={color.onPrimary} />
          </LinearGradient>
        </Animated.View>
        <View style={styles.flex}>
          <AppText variant="title" weight="extrabold" accessibilityRole="header" testID="now-title">
            {copy.feed.titles[part]}
          </AppText>
          <AppText variant="small" tone="muted">
            {copy.feed.lines[part]}
          </AppText>
        </View>
      </View>

      {now.map((item, i) => (
        <FadeIn key={item.key} delayMs={i * duration.stagger}>
          <View testID={`now-${item.key}`}>{item.node}</View>
        </FadeIn>
      ))}

      {more.length > 0 ? (
        <>
          <Pressable
            testID="more-toggle"
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            aria-expanded={open}
            onPress={() => {
              playHaptic(open ? 'tick' : 'select');
              moreOpenStore.set(!open);
            }}
            style={({ pressed }) => [styles.pill, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <View style={styles.stack}>
              {more.slice(0, 4).map((item, i) => (
                <View key={item.key} style={[styles.mini, i > 0 && styles.miniOverlap]}>
                  <Icon name={FEED_ICON[item.key]} tint={color.accent} small />
                </View>
              ))}
            </View>
            <AppText weight="extrabold" style={styles.flex}>
              {open ? copy.feed.less : copy.feed.more(more.length)}
            </AppText>
            <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
              <Icon name="chevron-down" tint={color.accent} />
            </Animated.View>
          </Pressable>
          {/* Kept mounted (their celebrations keep running); shown when open. */}
          <View style={[styles.more, !open && styles.hidden]} testID="more-cards">
            {more.map((item, i) =>
              open ? (
                <FadeIn key={item.key} delayMs={i * (duration.stagger / 2)}>
                  <View testID={`more-${item.key}`}>{item.node}</View>
                </FadeIn>
              ) : (
                <View key={item.key} testID={`more-${item.key}`}>
                  {item.node}
                </View>
              ),
            )}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  partIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.accentSoft,
    paddingHorizontal: spacing.md,
  },
  stack: { flexDirection: 'row' },
  mini: {
    width: size.chefCheck,
    height: size.chefCheck,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniOverlap: { marginLeft: -spacing.sm },
  more: { gap: spacing.md },
  hidden: { display: 'none' },
});
