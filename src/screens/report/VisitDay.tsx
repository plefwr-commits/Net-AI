// Stage 51 and Better help 4: the day of the next visit, for a reminder the
// evening before. The food report and the page for her doctor share it, since
// it's the same visit. "Not set" takes it back.

import { type ComponentRef, useRef } from 'react';
import { Pressable, ScrollView } from 'react-native';

import { VISIT_DAYS_AHEAD } from '@core/careReport.ts';
import { addDays, isoWeekday } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { longDay } from '@/report/reportView.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.report;

export function VisitDay({ testID, today, visit, onPick }: { testID: string; today: LocalDate; visit: LocalDate | null; onPick: (day: LocalDate | null) => void }) {
  const days = Array.from({ length: VISIT_DAYS_AHEAD }, (_, i) => addDays(today, i));
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  // A day that's weeks away is on the screen when it opens, with the one before it.
  const shown = useRef(false);
  const showPicked = () => {
    const at = visit === null ? -1 : days.indexOf(visit);
    if (!shown.current && at > 0) list.current?.scrollTo({ x: at * (size.reportVisitDay + spacing.xs), animated: false });
    shown.current = true;
  };
  return (
    <ScrollView ref={list} onContentSizeChange={showPicked} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.visitRow} testID={`${testID}-days`}>
      <Pressable
        testID={`${testID}-none`}
        accessibilityRole="radio"
        accessibilityState={{ selected: visit === null }}
        accessibilityLabel={t.visitClear}
        onPress={() => onPick(null)}
        style={({ pressed }) => [styles.visitDay, visit === null ? styles.visitOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="close" tint={visit === null ? color.onPrimary : color.textMuted} small />
        <AppText variant="caption" weight="semibold" align="center" tone={visit === null ? 'onPrimary' : 'muted'}>
          {t.visitNone}
        </AppText>
      </Pressable>
      {days.map((day) => {
        const on = day === visit;
        const [, m, d] = day.split('-').map(Number);
        return (
          <Pressable
            key={day}
            testID={`${testID}-${day}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.visitDayLabel(longDay(day))}
            onPress={() => onPick(day)}
            style={({ pressed }) => [styles.visitDay, on ? styles.visitOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <AppText variant="caption" weight="semibold" tone={on ? 'onPrimary' : 'muted'}>
              {t.weekdaysShort[isoWeekday(day) - 1]}
            </AppText>
            <AppText variant="bodyLarge" weight="semibold" tone={on ? 'onPrimary' : 'default'}>
              {String(d)}
            </AppText>
            <AppText variant="caption" tone={on ? 'onPrimary' : 'muted'}>
              {copy.months[m - 1]}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = sheet(() => ({
  visitRow: { gap: spacing.xs, paddingVertical: spacing.xs },
  visitDay: {
    width: size.reportVisitDay,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  visitOn: { backgroundColor: color.chosen, borderColor: color.chosen },
}));
