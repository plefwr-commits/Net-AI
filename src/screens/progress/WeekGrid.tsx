// The last 4 weeks, a tile for each day: it fills in from corner to corner when
// it's first in view. Each day opens its day sheet. With Reduce Motion it's
// simply full.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { isoWeekday } from '@core/days.ts';
import type { GridState, Progress } from '@core/progress.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const CELL: Record<GridState, string> = colorMap(() => ({
  none: color.surfaceRaised,
  logged: color.accentSoft,
  protein: color.protein,
}));

const DAYS = 7;
const WEEKS = [0, 1, 2, 3];
/** How long one tile takes, as a share of the whole wave, and how much later a week is than a day. */
const ONE = 0.35;
const WEEK_STEP = 1.6;
const LAST = (WEEKS.length - 1) * WEEK_STEP + (DAYS - 1);

function dayTitle(date: LocalDate) {
  const [, month, day] = date.split('-').map(Number);
  return copy.days.title(copy.weekdays[isoWeekday(date) - 1], copy.monthsLong[month - 1], day);
}

export function WeekGrid({ grid, today, go, onOpen }: { grid: Progress['grid']; today: LocalDate; go: boolean; onOpen: (date: LocalDate) => void }) {
  const reduceMotion = useReduceMotion();
  const [wave] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      wave.setValue(1);
      return;
    }
    if (!go) return;
    const fill = Animated.timing(wave, { toValue: 1, duration: duration.gridWave, easing: Easing.linear, useNativeDriver: true });
    fill.start();
    return () => fill.stop();
  }, [reduceMotion, go, wave]);
  return (
    <>
      <View style={styles.weeks} testID="progress-grid">
        {WEEKS.map((week) => (
          <View key={week} style={styles.week}>
            {grid.slice(week * DAYS, week * DAYS + DAYS).map((cell, i) => {
              const from = ((week * WEEK_STEP + i) / LAST) * (1 - ONE);
              return (
                <Pressable
                  key={cell.date}
                  testID={`cell-${cell.date}`}
                  accessibilityRole="button"
                  accessibilityLabel={copy.progress.cell(dayTitle(cell.date), cell.state)}
                  onPress={() => onOpen(cell.date)}
                  style={({ pressed }) => [styles.cell, { opacity: pressed ? opacity.pressed : opacity.full }]}
                >
                  {cell.state === 'none' ? null : (
                    <Animated.View
                      style={[styles.fill, { transform: [{ scale: wave.interpolate({ inputRange: [from, from + ONE * 0.6, from + ONE], outputRange: [0, 1.12, 1], extrapolate: 'clamp' }) }] }]}
                    >
                      {/* Some of these let what's under them through: on the card's own white they match the key below. */}
                      <View style={[styles.color, { backgroundColor: CELL[cell.state] }]} />
                    </Animated.View>
                  )}
                  {cell.date === today ? <View style={styles.today} /> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: CELL.logged }]} />
        <AppText variant="caption" tone="secondary">
          {copy.progress.legendLogged}
        </AppText>
        <View style={[styles.swatch, { backgroundColor: CELL.protein }]} />
        <AppText variant="caption" tone="secondary">
          {copy.progress.legendProtein}
        </AppText>
      </View>
      <AppText variant="caption" tone="secondary">
        {copy.progress.gridHint}
      </AppText>
    </>
  );
}

const styles = sheet(() => ({
  weeks: { gap: spacing.xs },
  week: { flexDirection: 'row', gap: spacing.xs },
  cell: { flex: 1, aspectRatio: 1, maxHeight: size.progressCell * 2, borderRadius: radius.sm, backgroundColor: CELL.none },
  fill: { ...StyleSheet.absoluteFill, borderRadius: radius.sm, backgroundColor: color.surface, overflow: 'hidden' },
  color: { flex: 1 },
  today: { ...StyleSheet.absoluteFill, borderRadius: radius.sm, borderWidth: size.borderWidth, borderColor: color.text },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: size.pageDot * 2, height: size.pageDot * 2, borderRadius: radius.sm },
}));
