// Stage 55: the comeback run on Home. Three days to fill with a meal inside a
// week: filled days burn as little flames, the next one glows gold and
// breathes until today has a meal, and the last waits in glass. It leads the
// Now feed while someone is away or on a run, and shows the finish for the rest
// of that day. With Reduce Motion the track is simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { Fragment, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { COMEBACK_XP, type ComebackView, RUN_DAYS, runDaysToGo } from '@core/comeback.ts';
import { isoWeekday } from '@core/days.ts';
import { withName } from '@core/personal.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, letterSpacing, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const cb = copy.comeback;

type NodeState = 'done' | 'next' | 'waiting';

export function ComebackCard({ view, today, name, onLog }: { view: Exclude<ComebackView, { state: 'none' }>; today: LocalDate; name: string | null; onLog: () => void }) {
  const away = view.state === 'away';
  const filled = away ? 0 : view.day;
  const loggedToday = !away && view.loggedToday;
  const done = !away && view.finishedToday;
  const more = RUN_DAYS - filled;

  const title = away ? withName(cb.awayTitle, name) : done ? cb.doneTitle : cb.dayTitle(Math.min(filled + (loggedToday ? 0 : 1), RUN_DAYS), RUN_DAYS);
  let body: string;
  let extra: string | null = null;
  if (away) body = cb.awayBody(RUN_DAYS, COMEBACK_XP);
  else if (done) body = cb.doneBody(COMEBACK_XP);
  else {
    const toGo = runDaysToGo(view.run, today);
    const runLine = toGo === 0 ? cb.runBodyToday(COMEBACK_XP) : cb.runBody(more, cb.weekdays[isoWeekday(view.run.ends) - 1], COMEBACK_XP);
    if (loggedToday) {
      body = cb.todayCounts;
      extra = runLine;
    } else body = runLine;
  }

  const nodes: NodeState[] = Array.from({ length: RUN_DAYS }, (_, i) => (i < filled ? 'done' : i === filled && !loggedToday ? 'next' : 'waiting'));

  return (
    <Card testID="comeback-card" accent={color.comebackSoft}>
      <View style={styles.head}>
        <AppText variant="caption" weight="extrabold" tone="gold" style={[styles.flex, styles.eyebrow]}>
          {cb.eyebrow}
        </AppText>
        <View style={[styles.pill, done ? styles.pillDone : null]}>
          <AppText variant="caption" weight="extrabold" tone="gold" testID="comeback-xp">
            {copy.levels.xpGain(COMEBACK_XP)}
          </AppText>
        </View>
      </View>
      <View style={styles.titleBlock}>
        <AppText variant="bodyLarge" weight="extrabold" testID="comeback-title">
          {title}
        </AppText>
        <AppText variant="small" tone="muted" testID="comeback-body">
          {body}
        </AppText>
        {extra ? (
          <AppText variant="small" weight="semibold" testID="comeback-extra">
            {extra}
          </AppText>
        ) : null}
      </View>

      <View style={styles.track} accessibilityRole="list">
        {nodes.map((state, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={[styles.line, state === 'done' ? styles.lineDone : null]} /> : null}
            <Node day={i + 1} state={state} index={i} />
          </Fragment>
        ))}
      </View>

      {!done && !loggedToday ? <SecondaryButton testID="comeback-log" label={cb.logButton} leading={<Icon name="add" tint={color.accent} small />} onPress={onLog} /> : null}
    </Card>
  );
}

function Node({ day, state, index }: { day: number; state: NodeState; index: number }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(0));
  const next = state === 'next';

  useEffect(() => {
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    const steps: Animated.CompositeAnimation[] = [
      Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, delay: index * duration.weekNodeStagger, useNativeDriver: true }),
    ];
    if (next) {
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
  }, [reduceMotion, pop, glow, index, next]);

  const scale = Animated.multiply(
    pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
    glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }),
  );

  return (
    <View style={styles.nodeCol} accessible accessibilityLabel={state === 'done' ? cb.nodeDone(day) : cb.nodeToDo(day)} testID={`comeback-node-${day}-${state}`}>
      <Animated.View style={[styles.node, { opacity: pop, transform: [{ scale }] }, next ? styles.nodeNext : state === 'waiting' ? styles.nodeWaiting : null]}>
        {state === 'done' ? (
          <View style={styles.fill}>
            <LinearGradient colors={gradient.flame} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={StyleSheet.absoluteFill} />
          </View>
        ) : null}
        {state === 'done' ? (
          <Icon name="flame" tint={color.onPrimary} small />
        ) : (
          <AppText variant="small" weight="extrabold" tone={next ? 'gold' : 'muted'}>
            {String(day)}
          </AppText>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  eyebrow: { textTransform: 'uppercase', letterSpacing: letterSpacing.label },
  pill: {
    borderRadius: radius.pill,
    backgroundColor: color.comebackFaint,
    borderWidth: size.borderWidth,
    borderColor: color.comebackSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  pillDone: { borderColor: color.gold },
  titleBlock: { gap: spacing.xxs },
  track: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  line: { flex: 1, height: size.comebackLine, borderRadius: radius.pill, backgroundColor: color.weekLine },
  lineDone: { backgroundColor: color.comeback },
  nodeCol: { alignItems: 'center' },
  node: { width: size.comebackNode, height: size.comebackNode, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  fill: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, overflow: 'hidden' },
  nodeNext: {
    borderWidth: size.unlockRim / 2,
    borderColor: color.unlock,
    backgroundColor: color.unlockFaint,
    shadowColor: color.unlock,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur / 2,
    shadowOffset: { width: 0, height: 0 },
  },
  nodeWaiting: { backgroundColor: color.weekNodeLocked, borderWidth: size.borderWidth, borderColor: color.weekLine },
});
