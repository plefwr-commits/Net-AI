// Seven bars of protein, one per day, against a dashed target line. Days that
// reach the target glow and carry a star. Bars grow in one after another once
// `go` says so (the chart is in view), and each star pops as its bar gets there;
// with Reduce Motion they are simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import type { ProgressDay } from '@core/progress.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** The chart tops out this far above the target, so the target line sits inside it. */
const TARGET_HEADROOM = 1.15;

export function ProteinBars({ days, targetG, today, go = true, delayMs = 0 }: { days: readonly ProgressDay[]; targetG: number; today: string; go?: boolean; delayMs?: number }) {
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => days.map(() => new Animated.Value(reduceMotion ? 1 : 0)));
  // Bars grow in the space under the stars; the scale tops out a little above
  // the target (or the best day), so the target line always sits inside.
  const area = size.progressChart - size.iconMd - spacing.xxs;
  const top = Math.max(targetG * TARGET_HEADROOM, ...days.map((d) => d.proteinG), 1);
  const targetY = (targetG / top) * area;

  useEffect(() => {
    if (reduceMotion) {
      for (const v of grow) v.setValue(1);
      return;
    }
    if (!go) return;
    const animation = Animated.parallel(
      grow.map((v, i) => Animated.timing(v, { toValue: 1, duration: duration.barGrow, delay: delayMs + i * duration.barStagger, easing: Easing.out(Easing.back(1.3)), useNativeDriver: true })),
    );
    animation.start();
    return () => animation.stop();
  }, [grow, reduceMotion, go, delayMs]);

  return (
    <View style={styles.wrap}>
      {targetG > 0 ? (
        <View style={styles.key}>
          <View style={[styles.dash, styles.keyDash]} />
          <AppText variant="caption" weight="semibold" tone="protein">
            {copy.progress.target(targetG)}
          </AppText>
        </View>
      ) : null}
      <View style={[styles.chart, { height: size.progressChart }]}>
        {targetG > 0 ? <View style={[styles.target, styles.dash, { bottom: targetY }]} pointerEvents="none" /> : null}
        {days.map((day, i) => {
          const h = Math.max((day.proteinG / top) * area, day.meals > 0 ? size.progressBar / 3 : 0);
          return (
            <View
              key={day.date}
              style={styles.column}
              accessible
              accessibilityLabel={copy.progress.bar(copy.weekdays[day.weekday - 1], day.proteinG, day.hit)}
              testID={`bar-${day.date}`}
            >
              {day.hit ? (
                // It comes up with the top of its bar, and pops as the bar gets there.
                <Animated.View style={{ transform: [{ scale: grow[i].interpolate({ inputRange: [0, 0.75, 1, 1.1], outputRange: [0, 0.3, 1, 1.3] }) }] }}>
                  <Icon name="star" tint={color.gold} />
                </Animated.View>
              ) : null}
              <Animated.View
                style={[
                  styles.bar,
                  { height: h, transformOrigin: 'bottom', transform: [{ scaleY: grow[i] }] },
                  day.hit ? styles.glow : null,
                ]}
              >
                {day.hit ? (
                  <LinearGradient colors={gradient.protein} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={StyleSheet.absoluteFill} />
                ) : null}
              </Animated.View>
            </View>
          );
        })}
      </View>
      <View style={styles.labels}>
        {days.map((day) => (
          <AppText
            key={day.date}
            variant="caption"
            weight={day.date === today ? 'bold' : 'semibold'}
            tone={day.date === today ? 'default' : 'muted'}
            align="center"
            style={styles.label}
          >
            {copy.weekdays[day.weekday - 1].slice(0, 3)}
          </AppText>
        ))}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.xs },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: spacing.xs },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xxs },
  bar: { width: size.progressBar, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: color.proteinSoft },
  glow: { shadowColor: color.protein, shadowOpacity: opacity.soft, shadowRadius: size.glowBlur / 2, shadowOffset: { width: 0, height: 0 } },
  target: { position: 'absolute', left: 0, right: 0 },
  dash: { borderTopWidth: size.borderWidth, borderStyle: 'dashed', borderColor: color.protein },
  key: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-end' },
  keyDash: { width: size.iconMd },
  labels: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.xs },
  label: { flex: 1 },
}));
