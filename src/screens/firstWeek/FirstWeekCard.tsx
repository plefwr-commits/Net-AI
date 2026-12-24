// Stage 54: "Your first week" on Home. A seven-day track: the days already
// open are filled with what they opened, today is ringed and breathes, and the
// days still to come wait behind a lock. Under it, what opens next, with a
// "Can't wait? Open it now" for one early open a day, and a way to open
// everything at once. With Reduce Motion the track is simply there.

import { type Href, router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { FIRST_WEEK_DAYS, type FirstWeekView, UNLOCKS, type UnlockKey, unlockDay } from '@core/firstWeek.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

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

/** `eat`: for the people who have "What should I eat?", which is where Cook this is. */
export function openUnlock(key: UnlockKey, eat: boolean): void {
  const route: Href | null = key === 'cook' && eat ? { pathname: '/eat', params: { when: 'now' } } : UNLOCK_ROUTE[key];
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

export function FirstWeekCard({ view, eat, onOpenEarly, onEverything }: { view: FirstWeekView; eat: boolean; onOpenEarly: () => void; onEverything: () => void }) {
  const day = view.day ?? FIRST_WEEK_DAYS;
  const days = trackDays(view);
  const done = view.next === null && day >= FIRST_WEEK_DAYS;
  const todayKey = view.today;
  const title = done ? fw.doneTitle : day === 1 || !todayKey ? fw.dayOneTitle : fw.newToday(fw.names[todayKey]);
  const body = done ? fw.doneBody : day === 1 || !todayKey ? fw.dayOneBody : fw.blurbs[todayKey];
  const next = view.next;

  return (
    <Card testID="first-week-card">
      <View style={styles.head}>
        <AppText variant="caption" weight="semibold" tone="secondary" style={styles.flex}>
          {fw.eyebrow}
        </AppText>
        <View style={styles.dayPill}>
          <AppText variant="caption" weight="semibold" tone="secondary" testID="first-week-day">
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
          openUnlock(todayKey, eat);
        }}
        style={styles.titleBlock}
      >
        <AppText variant="bodyLarge" weight="semibold" testID="first-week-title">
          {title}
        </AppText>
        <AppText variant="small" tone="secondary">
          {body}
        </AppText>
      </Pressable>

      <WeekTrack days={days} />

      {next ? (
        <View style={styles.next} testID="first-week-next">
          <View style={styles.lockDot}>
            <Icon name="lock-closed-outline" tint={color.textSecondary} small />
          </View>
          <View style={styles.flex}>
            <AppText variant="small" weight="semibold">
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
              <AppText variant="caption" tone="secondary" testID="first-week-opened-early">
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
          today ? styles.nodeToday : day.state === 'locked' ? styles.nodeLocked : styles.nodeOpen,
        ]}
      >
        <Icon name={day.state === 'locked' ? 'lock-closed-outline' : day.icon} tint={day.state === 'locked' ? color.textMuted : color.onPrimary} small />
      </Animated.View>
      <AppText variant="caption" weight="semibold" tone={today ? 'default' : 'muted'} align="center">
        {String(day.day)}
      </AppText>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dayPill: {
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  titleBlock: { gap: spacing.xxs },
  track: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: spacing.sm },
  line: { flex: 1, height: size.weekLine, borderRadius: radius.pill, backgroundColor: color.track, marginTop: (size.weekNodeToday - size.weekLine) / 2 },
  lineDone: { backgroundColor: color.accentDeep },
  nodeCol: { alignItems: 'center', gap: spacing.xxs, minWidth: size.weekNodeToday },
  node: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: (size.weekNodeToday - size.weekNode) / 2,
  },
  nodeOpen: { backgroundColor: color.accentDeep },
  nodeToday: { marginTop: 0, backgroundColor: color.accent, borderWidth: size.unlockRim / 2, borderColor: color.text },
  nodeLocked: { backgroundColor: color.surfaceRaised },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
    padding: spacing.md,
  },
  lockDot: {
    width: size.weekNode,
    height: size.weekNode,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceHigh,
  },
}));
