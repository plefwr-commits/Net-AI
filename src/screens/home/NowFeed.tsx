// Home's Now feed (Stage 25). A quiet header for the time of day, the cards
// that matter right now fading in one after another, and "More for today", a
// row with the hidden cards' icons that opens to show the rest (and closes
// again). Reduce Motion: no fading.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import type { DayPart, FeedKey } from '@/home/feedOrder.ts';
import { AppText } from '@/components/AppText.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { createStore, useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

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
  change: 'thermometer',
  baby: 'footsteps',
  help: 'heart',
  recovery: 'battery-charging',
  kind: 'heart-circle',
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
  const [turn] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    const anim = Animated.spring(turn, { toValue: open ? 1 : 0, friction: 6, tension: 120, useNativeDriver: true });
    if (reduceMotion) turn.setValue(open ? 1 : 0);
    else anim.start();
    return () => anim.stop();
  }, [open, turn, reduceMotion]);

  return (
    <View style={styles.root} testID="now-feed">
      <View style={styles.head}>
        <AppText variant="title" weight="semibold" accessibilityRole="header" testID="now-title">
          {copy.feed.titles[part]}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.feed.lines[part]}
        </AppText>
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
            style={({ pressed }) => [styles.pill, pressed ? styles.pillPressed : null]}
          >
            <View style={styles.stack}>
              {more.slice(0, 4).map((item, i) => (
                <View key={item.key} style={[styles.mini, i > 0 && styles.miniOverlap]}>
                  <Icon name={FEED_ICON[item.key]} tint={color.textSecondary} small />
                </View>
              ))}
            </View>
            <AppText variant="small" weight="semibold" style={styles.flex}>
              {open ? copy.feed.less : copy.feed.more(more.length)}
            </AppText>
            <Animated.View style={{ transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
              <Icon name="chevron-down" tint={color.textMuted} small />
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

const styles = sheet(() => ({
  flex: { flex: 1 },
  root: { gap: spacing.md },
  head: { gap: spacing.xxs, marginBottom: spacing.xs },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.rowMin - spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.lg,
  },
  pillPressed: { backgroundColor: color.surfaceRaised },
  stack: { flexDirection: 'row' },
  mini: {
    width: size.chefCheck,
    height: size.chefCheck,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.surface,
    backgroundColor: color.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniOverlap: { marginLeft: -spacing.sm },
  more: { gap: spacing.md },
  hidden: { display: 'none' },
}));
