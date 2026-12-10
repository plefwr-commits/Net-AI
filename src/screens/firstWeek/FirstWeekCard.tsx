// Stage 54: "Your first week" on Home. A seven-day track: the days already
// open glow lime with what they opened, today glows gold and breathes, and the
// days still to come wait behind a lock. Under it, what opens next, with a
// "Can't wait? Open it now" for one early open a day, and a way to open
// everything at once. With Reduce Motion the track is simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { type Href, router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { FIRST_WEEK_DAYS, type FirstWeekView, UNLOCKS, type UnlockKey, unlockDay } from '@core/firstWeek.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, letterSpacing, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** Each unlock's icon, on the track and in the celebration. */
export const UNLOCK_ICON: Record<UnlockKey, IconName> = {
  quests: 'flag',
  coach: 'chatbubbles',
  power: 'flash',
  cook: 'flame',
  feel: 'pulse',
  wrapped: 'trophy',
};
const DAY_ONE_ICON: IconName = 'restaurant';

/** Where "try it" goes for each unlock; Quests are right there on Home. */
export const UNLOCK_ROUTE: Record<UnlockKey, Href | null> = {
  quests: null,
  coach: '/coach',
  power: '/swap',
  cook: '/ideas',
  feel: '/lab',
  wrapped: '/season',
};

export function openUnlock(key: UnlockKey): void {
  const route = UNLOCK_ROUTE[key];
  if (route) router.push(route);
}

const fw = copy.firstWeek;

interface Day {
  day: number;
  key: UnlockKey | null;
  name: string;
  icon: IconName;
  state: 'open' | 'today' | 'locked';
}

function trackDays(view: FirstWeekView): Day[] {
  const day = view.day ?? FIRST_WEEK_DAYS;
  return Array.from({ length: FIRST_WEEK_DAYS }, (_, i) => {
    const n = i + 1;
    const unlock = UNLOCKS.find((u) => u.day === n);
    const key = unlock?.key ?? null;
    const isOpen = key === null || view.open.has(key);
    return {
      day: n,
      key,
      name: key ? fw.names[key] : fw.dayOneName,
      icon: key ? UNLOCK_ICON[key] : DAY_ONE_ICON,
      state: n === day ? 'today' : isOpen ? 'open' : 'locked',
    };
  });
}

export function FirstWeekCard({ view, onOpenEarly, onEverything }: { view: FirstWeekView; onOpenEarly: () => void; onEverything: () => void }) {
  const day = view.day ?? FIRST_WEEK_DAYS;
  const days = trackDays(view);
  const done = view.next === null && day >= FIRST_WEEK_DAYS;
  const todayKey = view.today;
  const title = done ? fw.doneTitle : day === 1 || !todayKey ? fw.dayOneTitle : fw.newToday(fw.names[todayKey]);
  const body = done ? fw.doneBody : day === 1 || !todayKey ? fw.dayOneBody : fw.blurbs[todayKey];
  const next = view.next;

  return (
    <Card testID="first-week-card" accent={color.unlockSoft}>
      <View style={styles.head}>
        <AppText variant="caption" weight="extrabold" tone="gold" style={[styles.flex, styles.eyebrow]}>
          {fw.eyebrow}
        </AppText>
        <View style={styles.dayPill}>
          <AppText variant="caption" weight="extrabold" tone="gold" testID="first-week-day">
            {fw.dayOf(Math.min(day, FIRST_WEEK_DAYS))}
          </AppText>
        </View>
      </View>
      <Pressable
        testID="first-week-today"
        accessibilityRole={todayKey && UNLOCK_ROUTE[todayKey] ? 'button' : undefined}
        disabled={!todayKey || !UNLOCK_ROUTE[todayKey] || done}
        onPress={() => {
          if (!todayKey) return;
          playHaptic('select');
          openUnlock(todayKey);
        }}
        style={styles.titleBlock}
      >
        <AppText variant="bodyLarge" weight="extrabold" testID="first-week-title">
          {title}
        </AppText>
        <AppText variant="small" tone="muted">
          {body}
        </AppText>
      </Pressable>

      <WeekTrack days={days} />

      {next ? (
        <View style={styles.next} testID="first-week-next">
          <View style={styles.lockDot}>
            <Icon name="lock-closed" tint={color.unlock} small />
          </View>
          <View style={styles.flex}>
            <AppText variant="small" weight="extrabold">
              {next.day === day + 1 ? fw.tomorrow(fw.names[next.key]) : fw.onDay(unlockDay(next.key), fw.names[next.key])}
            </AppText>
            {view.canOpenEarly ? (
              <TextLink
                inline
                testID="first-week-open-now"
                label={fw.openNow}
                onPress={() => {
                  playHaptic('milestone');
                  onOpenEarly();
                }}
              />
            ) : view.openedEarlyToday ? (
              <AppText variant="caption" tone="muted" testID="first-week-opened-early">
                {fw.openedEarly}
              </AppText>
            ) : null}
          </View>
        </View>
      ) : null}
      {next ? <TextLink inline tone="muted" testID="first-week-everything" label={fw.everything} onPress={onEverything} /> : null}
    </Card>
  );
}

function WeekTrack({ days }: { days: Day[] }) {
  return (
    <View style={styles.track} accessibilityRole="list">
      {days.map((d, i) => (
        <Fragment key={d.day}>
          {i > 0 ? <View style={[styles.line, d.state !== 'locked' ? styles.lineDone : null]} /> : null}
          <Node day={d} index={i} />
        </Fragment>
      ))}
    </View>
  );
}

function Node({ day, index }: { day: Day; index: number }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(0));
  const today = day.state === 'today';

  useEffect(() => {
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    const steps: Animated.CompositeAnimation[] = [
      Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, delay: index * duration.weekNodeStagger, useNativeDriver: true }),
    ];
    if (today) {
      steps.push(
        Animated.loop(
          Animated.sequence([
            Animated.timing(glow, { toValue: 1, duration: duration.weekNodeGlow / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
            Animated.timing(glow, { toValue: 0, duration: duration.weekNodeGlow / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          ]),
        ),
      );
    }
    const run = Animated.sequence(steps);
    run.start();
    return () => run.stop();
  }, [reduceMotion, pop, glow, index, today]);

  const scale = Animated.multiply(
    pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
    glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }),
  );
  const nodeSize = today ? size.weekNodeToday : size.weekNode;
  const label =
    day.state === 'today' ? fw.nodeToday(day.day, day.name) : day.state === 'open' ? fw.nodeOpen(day.day, day.name) : fw.nodeLocked(day.day, day.name);

  return (
    <View style={styles.nodeCol} accessible accessibilityLabel={label} testID={`first-week-node-${day.day}-${day.state}`}>
      <Animated.View
        style={[
          styles.node,
          { width: nodeSize, height: nodeSize, opacity: pop, transform: [{ scale }] },
          today ? styles.nodeToday : day.state === 'locked' ? styles.nodeLocked : null,
        ]}
      >
        {day.state === 'locked' ? null : (
          <View style={styles.fill}>
            <LinearGradient colors={today ? gradient.unlockVault : gradient.weekNode} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          </View>
        )}
        <Icon name={day.state === 'locked' ? 'lock-closed' : day.icon} tint={day.state === 'locked' ? color.weekNodeLockedIcon : color.onPrimary} small />
      </Animated.View>
      <AppText variant="caption" weight={today ? 'extrabold' : 'semibold'} tone={today ? 'gold' : 'muted'} align="center">
        {String(day.day)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  eyebrow: { textTransform: 'uppercase', letterSpacing: letterSpacing.label },
  dayPill: {
    borderRadius: radius.pill,
    backgroundColor: color.unlockFaint,
    borderWidth: size.borderWidth,
    borderColor: color.unlockSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  titleBlock: { gap: spacing.xxs },
  track: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: spacing.sm },
  line: { flex: 1, height: size.weekLine, borderRadius: radius.pill, backgroundColor: color.weekLine, marginTop: (size.weekNodeToday - size.weekLine) / 2 },
  lineDone: { backgroundColor: color.weekLineDone },
  nodeCol: { alignItems: 'center', gap: spacing.xxs, minWidth: size.weekNodeToday },
  node: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: (size.weekNodeToday - size.weekNode) / 2,
  },
  fill: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, overflow: 'hidden' },
  nodeToday: {
    marginTop: 0,
    borderWidth: size.unlockRim / 2,
    borderColor: color.unlock,
    shadowColor: color.unlock,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur / 2,
    shadowOffset: { width: 0, height: 0 },
  },
  nodeLocked: { backgroundColor: color.weekNodeLocked, borderWidth: size.borderWidth, borderColor: color.weekLine },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: color.unlockFaint,
    padding: spacing.md,
  },
  lockDot: {
    width: size.weekNode,
    height: size.weekNode,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.unlockSoft,
  },
});
