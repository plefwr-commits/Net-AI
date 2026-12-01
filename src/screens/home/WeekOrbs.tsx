// This week on Home: seven small orbs, Monday to Sunday, each filled by that
// day's protein. Tap one to see the day.

import { Pressable, StyleSheet, View } from 'react-native';

import type { DayOrb } from '@core/dayOrbs.ts';

import { AppText } from '@/components/AppText.tsx';
import { MiniOrb } from '@/components/MiniOrb.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { duration, opacity, spacing } from '@/theme/tokens.ts';

export function WeekOrbs({ orbs, proteinByDate, onOpen }: { orbs: readonly DayOrb[]; proteinByDate: ReadonlyMap<string, number>; onOpen: (date: string) => void }) {
  return (
    <View style={styles.row} testID="week-orbs">
      {orbs.map((orb, i) => {
        const weekday = copy.weekdays[orb.weekday - 1];
        return (
          <Pressable
            key={orb.date}
            testID={`day-orb-${orb.date}`}
            accessibilityRole="button"
            accessibilityLabel={copy.days.orb(weekday, proteinByDate.get(orb.date) ?? 0, orb.hit, orb.future)}
            disabled={orb.future}
            onPress={() => {
              playHaptic('select');
              onOpen(orb.date);
            }}
            style={({ pressed }) => [styles.day, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <MiniOrb fill={orb.fill} hit={orb.hit} isToday={orb.isToday} future={orb.future} delayMs={i * duration.dayOrbStagger} />
            <AppText variant="caption" weight={orb.isToday ? 'extrabold' : 'semibold'} tone={orb.isToday ? 'default' : 'muted'}>
              {weekday.slice(0, 1)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: spacing.xxs },
});
