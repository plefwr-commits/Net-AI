// "Your first week" on Home: a seven-day tour of an app that's already open.
// Seven beads on a gold thread. What someone has tried has a tick, today is
// bigger and breathes, and the two games that come later are wrapped as gifts.
// Under the thread, what today's bead is about and a button straight to it; tap
// any other bead to look ahead or back. A gift can be opened early, and "I know
// my way around" puts the tour away. With Reduce Motion the thread is simply
// there.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { FIRST_WEEK_DAYS, type FirstWeekView, type GuideKey, isTipKey, isUnlockKey, tour } from '@core/firstWeek.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { goesSomewhere, GUIDE_ICON, openGuide } from '@/firstWeek/tour.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const fw = copy.firstWeek;

interface Day {
  day: number;
  key: GuideKey;
  /** Tried, eaten, or a game that's here. */
  done: boolean;
  /** A game that hasn't arrived. */
  coming: boolean;
  today: boolean;
}

function tourDays(view: FirstWeekView, eat: boolean, ate: boolean): Day[] {
  return tour(eat).map((key, i) => ({
    day: i + 1,
    key,
    done: isTipKey(key) ? view.tried.has(key) : isUnlockKey(key) ? view.open.has(key) : ate,
    coming: isUnlockKey(key) && !view.open.has(key),
    today: i + 1 === view.day,
  }));
}

function wordsFor(d: Day, view: FirstWeekView): { eyebrow: string | null; title: string; body: string } {
  if (d.key === 'start') return d.done ? { eyebrow: null, title: fw.dayOneDoneTitle, body: fw.dayOneDoneBody } : { eyebrow: null, title: fw.dayOneTitle, body: fw.dayOneBody };
  if (d.today && d.day === FIRST_WEEK_DAYS && !view.graduate) return { eyebrow: null, title: fw.doneTitle, body: fw.doneBody };
  const eyebrow = d.coming
    ? d.day === (view.day ?? 1) + 1
      ? fw.comesTomorrow
      : fw.comesOn(d.day)
    : isUnlockKey(d.key)
      ? d.today
        ? fw.newToday
        : fw.day(d.day)
      : d.done
        ? fw.tried
        : d.today
          ? fw.today
          : fw.day(d.day);
  return { eyebrow, title: fw.names[d.key], body: fw.blurbs[d.key] };
}

/** `eat`: they have "What should I eat?". `ate`: a meal has been logged. */
export function FirstWeekCard({ view, eat, ate, onOpenEarly, onHide }: { view: FirstWeekView; eat: boolean; ate: boolean; onOpenEarly: () => void; onHide: () => void }) {
  const day = Math.min(view.day ?? FIRST_WEEK_DAYS, FIRST_WEEK_DAYS);
  const days = tourDays(view, eat, ate);
  // Whichever bead was tapped; a new day starts on its own bead.
  const [picked, setPicked] = useState<{ on: number; day: number } | null>(null);
  const shown = days[(picked && picked.on === day ? picked.day : day) - 1];
  const words = wordsFor(shown, view);
  const next = view.next;
  const openNow = next ? (
    <TextLink
      inline
      testID="first-week-open-now"
      label={fw.openNow}
      onPress={() => {
        playHaptic('milestone');
        onOpenEarly();
      }}
    />
  ) : null;
  const key = shown.key;

  return (
    <Card testID="first-week-card">
      <View style={styles.head}>
        <AppText variant="caption" weight="semibold" tone="secondary" style={styles.flex}>
          {fw.eyebrow}
        </AppText>
        <View style={styles.dayPill}>
          <AppText variant="caption" weight="semibold" tone="secondary" testID="first-week-day">
            {fw.dayOf(day)}
          </AppText>
        </View>
      </View>

      <View style={styles.track}>
        <View style={styles.thread} pointerEvents="none">
          <View style={[styles.threadDone, { flex: day - 1 }]} />
          <View style={{ flex: FIRST_WEEK_DAYS - day }} />
        </View>
        {days.map((d, i) => (
          <Bead
            key={d.day}
            day={d}
            index={i}
            picked={d.day === shown.day}
            onPress={() => {
              playHaptic('tick');
              setPicked({ on: day, day: d.day });
            }}
          />
        ))}
      </View>

      <FadeIn key={shown.day} style={styles.words}>
        {words.eyebrow ? (
          <AppText variant="caption" weight="semibold" tone="accent" testID="first-week-when">
            {words.eyebrow}
          </AppText>
        ) : null}
        <AppText variant="bodyLarge" weight="semibold" testID="first-week-title">
          {words.title}
        </AppText>
        <AppText variant="small" tone="secondary" testID="first-week-body">
          {words.body}
        </AppText>
      </FadeIn>

      {shown.coming && next?.key === key ? (
        openNow
      ) : key !== 'start' && !shown.coming && goesSomewhere(key) ? (
        <SecondaryButton
          testID="first-week-try"
          label={fw.tryIt[key]}
          leading={<Icon name={GUIDE_ICON[key]} tint={color.accent} small />}
          onPress={() => {
            playHaptic('select');
            openGuide(key);
          }}
        />
      ) : null}

      {next && !shown.coming ? (
        <View style={styles.gift} testID="first-week-next">
          <Icon name="gift-outline" tint={color.accent} />
          <View style={styles.flex}>
            <AppText variant="small" weight="semibold">
              {next.day === day + 1 ? fw.comingTomorrow(fw.names[next.key]) : fw.coming(next.day, fw.names[next.key])}
            </AppText>
            {openNow}
          </View>
        </View>
      ) : null}
      {day < FIRST_WEEK_DAYS ? <TextLink inline tone="muted" testID="first-week-hide" label={fw.hide} onPress={onHide} /> : null}
    </Card>
  );
}

function Bead({ day, index, picked, onPress }: { day: Day; index: number; picked: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(0));
  const breathes = day.today && !day.done;

  useEffect(() => {
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    const arrive = Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, delay: index * duration.weekNodeStagger, useNativeDriver: true });
    arrive.start();
    return () => arrive.stop();
  }, [reduceMotion, pop, index]);
  useEffect(() => {
    if (reduceMotion || !breathes) {
      glow.setValue(0);
      return;
    }
    const breath = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: duration.weekNodeGlow / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: duration.weekNodeGlow / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    breath.start();
    return () => breath.stop();
  }, [reduceMotion, glow, breathes]);

  const scale = Animated.multiply(
    pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
    glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }),
  );
  const beadSize = day.today ? size.weekNodeToday : size.weekNode;
  const icon: IconName = day.coming ? 'gift-outline' : day.done ? 'checkmark' : GUIDE_ICON[day.key];
  const gold = day.done || day.today;
  const name = fw.names[day.key];
  const label = day.coming ? fw.nodeComing(day.day, name) : day.done ? fw.nodeTried(day.day, name) : day.today ? fw.nodeToday(day.day, name) : fw.nodeOpen(day.day, name);

  return (
    <Pressable
      style={({ pressed }) => [styles.beadCol, { opacity: pressed ? opacity.pressed : opacity.full }]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: picked }}
      aria-selected={picked}
      testID={`first-week-day-${day.day}`}
      onPress={onPress}
    >
      <View style={styles.beadRow}>
        <Animated.View
          style={[styles.bead, { width: beadSize, height: beadSize, opacity: pop, transform: [{ scale }] }, gold ? styles.beadGold : styles.beadOpen, picked ? styles.beadPicked : null]}
        >
          <Icon name={icon} tint={gold ? color.onPrimary : color.accent} small />
        </Animated.View>
      </View>
      <AppText variant="caption" weight="semibold" tone={picked ? 'default' : 'muted'} align="center">
        {String(day.day)}
      </AppText>
    </Pressable>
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
  track: { flexDirection: 'row', paddingTop: spacing.xs },
  // From the middle of the first bead to the middle of the last.
  thread: {
    position: 'absolute',
    left: `${50 / FIRST_WEEK_DAYS}%`,
    right: `${50 / FIRST_WEEK_DAYS}%`,
    top: spacing.xs + (size.weekNodeToday - size.weekLine) / 2,
    height: size.weekLine,
    borderRadius: radius.pill,
    backgroundColor: color.track,
    flexDirection: 'row',
  },
  threadDone: { borderRadius: radius.pill, backgroundColor: color.accentDeep },
  beadCol: { flex: 1, alignItems: 'center', gap: spacing.xxs, minHeight: size.touchMin },
  beadRow: { height: size.weekNodeToday, justifyContent: 'center' },
  bead: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  beadGold: { backgroundColor: color.accentDeep },
  beadOpen: { backgroundColor: color.surface, borderWidth: size.borderWidth, borderColor: color.accentDeep },
  beadPicked: { borderWidth: size.unlockRim / 2, borderColor: color.text },
  words: { gap: spacing.xxs, paddingVertical: spacing.xs },
  gift: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
    padding: spacing.md,
  },
}));
