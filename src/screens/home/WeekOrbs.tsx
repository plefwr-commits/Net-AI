// This week on Home: seven small orbs, Monday to Sunday, each filled by that
// day's protein. Tap one to see the day.

import { Pressable, StyleSheet, View } from 'react-native';

import type { DayOrb } from '@core/dayOrbs.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { MiniOrb } from '@/components/MiniOrb.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function WeekOrbs({
  orbs,
  proteinByDate,
  questDays,
  onOpen,
}: {
  orbs: readonly DayOrb[];
  proteinByDate: ReadonlyMap<string, number>;
  /** Days whose three quests were all done: a gold dot under the letter. */
  questDays: ReadonlySet<string>;
  onOpen: (date: string) => void;
}) {
  // Stage 45: with numbers off, an orb is read out by its day only (no grams).
  const numbersOff = useNumbersOff();
  return (
    <View style={styles.row} testID="week-orbs">
      {orbs.map((orb, i) => {
        const weekday = copy.weekdays[orb.weekday - 1];
        return (
          <Pressable
            key={orb.date}
            testID={`day-orb-${orb.date}`}
            accessibilityRole="button"
            accessibilityLabel={numbersOff ? weekday : copy.days.orb(weekday, proteinByDate.get(orb.date) ?? 0, orb.hit, orb.future)}
            disabled={orb.future}
            onPress={() => {
              playHaptic('select');
              playSound('open');
              onOpen(orb.date);
            }}
            style={({ pressed }) => [styles.day, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <MiniOrb fill={orb.fill} hit={orb.hit} isToday={orb.isToday} future={orb.future} delayMs={i * duration.dayOrbStagger} />
            <AppText variant="caption" weight={orb.isToday ? 'extrabold' : 'semibold'} tone={orb.isToday ? 'default' : 'muted'}>
              {weekday.slice(0, 1)}
            </AppText>
            <View
              style={[styles.dot, { backgroundColor: questDays.has(orb.date) ? color.gold : 'transparent' }]}
              testID={questDays.has(orb.date) ? `quest-dot-${orb.date}` : undefined}
              accessibilityLabel={questDays.has(orb.date) ? copy.quests.weekDot : undefined}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: spacing.xxs },
  dot: { width: size.pageDot / 1.5, height: size.pageDot / 1.5, borderRadius: radius.pill },
});
