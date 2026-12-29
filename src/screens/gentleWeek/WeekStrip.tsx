// Her gentle week in one line on Today: seven small marks, gold on the strong
// days and a moon on the ones for rest. A tap opens the week.

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { isoWeekday } from '@core/days.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { MovesNow } from '@/move/movesNow.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { DayMark, dayName } from './parts.tsx';

export function WeekStrip({ week, testID }: { week: readonly MovesNow[]; testID: string }) {
  const t = copy.gentleWeek;
  const [today, next] = week;
  if (!today || !next) return null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t.stripLabel(dayName(today), dayName(next))}
      onPress={() => {
        playHaptic('select');
        router.push('/gentle-week');
      }}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      <View style={styles.head}>
        <AppText weight="semibold" style={styles.flex}>
          {t.title}
        </AppText>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </View>
      <View style={styles.days}>
        {week.map((day, i) => (
          <View key={day.date} style={styles.day}>
            <AppText variant="caption" weight={i === 0 ? 'bold' : 'semibold'} tone={i === 0 ? 'accent' : 'secondary'}>
              {copy.report.weekdaysShort[isoWeekday(day.date) - 1]}
            </AppText>
            <DayMark day={day} small />
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  card: {
    gap: spacing.md,
    paddingVertical: spacing.md + spacing.xxs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  pressed: { backgroundColor: color.surfaceRaised },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: spacing.xs },
}));
