// Better help 2: her last 14 days on one line of days. A column for hot flashes,
// a moon for a night sweat, and a dot for how she slept, bigger on a better
// night. A tap on a day says it in words. A day with nothing noted stays empty,
// so it never looks like a day without hot flashes.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { isoWeekday } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import { type ChangeDay, flashesByWeek, hadOn, lastDays, type Trigger } from '@core/perimenopause.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { weekdayDay } from '@/report/reportView.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.perimenopause;

/** 2.25 -> "2.3", 2 -> "2". */
export const average = (n: number) => String(Math.round(n * 10) / 10);

/** The fewest hot flashes the tallest column stands for, so one a day never looks like the worst day there is. */
const LEAST_TOP = 4;

interface Shown {
  date: LocalDate;
  day: ChangeDay | null;
  sleep: FeelGoodDay['sleep'] | null;
  /** What she had that day, once she has said. */
  had: Trigger[];
}

function words({ date, day, sleep }: Shown): string {
  const parts = [
    ...(day ? [t.dayFlashes(day.flashes)] : []),
    ...(day?.signs.includes('sweats') ? [t.daySweats] : []),
    ...(sleep ? [t.daySleep(copy.feelGood.levels.sleep[sleep - 1].toLowerCase())] : []),
  ];
  return `${weekdayDay(date)}: ${parts.length > 0 ? parts.join(', ') : t.dayNone}`;
}

function hadWords({ had }: Shown): string | null {
  return had.length > 0 ? t.dayHad(had.map((x) => t.triggers[x].toLowerCase()).join(', ')) : null;
}

export function ChangePicture({ days, spotted, feels, today }: { days: readonly ChangeDay[]; spotted: Readonly<Record<LocalDate, Trigger[]>>; feels: readonly FeelGoodDay[]; today: LocalDate }) {
  const [picked, setPicked] = useState<LocalDate | null>(null);
  const shown: Shown[] = lastDays(days, today).map(({ date, day }) => ({
    date,
    day,
    sleep: feels.find((f) => f.date === date)?.sleep ?? null,
    had: day?.had ? hadOn(day, spotted[date]) : [],
  }));
  const most = Math.max(...shown.map((s) => s.day?.flashes ?? 0));
  const top = Math.max(most, LEAST_TOP);
  // Only the highest column says its number; the rest are a tap away.
  const peak = most > 0 ? [...shown].reverse().find((s) => s.day?.flashes === most)?.date : undefined;
  const { now, before } = flashesByWeek(days, today);
  const one = shown.find((s) => s.date === picked) ?? null;
  const step = (size.changeMark - size.changeDotLeast) / 4;

  return (
    <Card testID="change-picture">
      {/* Two weeks without one need no average. */}
      {now !== null && (now > 0 || before) ? (
        <AppText variant="small" testID="change-average">
          {before !== null ? t.weekBoth(average(now), average(before)) : t.weekNow(average(now))}
        </AppText>
      ) : null}
      <View style={styles.chart}>
        <View style={styles.band} aria-hidden importantForAccessibility="no-hide-descendants">
          <AppText variant="caption" weight="semibold" tone="secondary">
            {t.rows.flashes}
          </AppText>
          <View style={[styles.row, styles.columns]}>
            {shown.map(({ date, day }) => (
              <View key={date} style={styles.columnCell}>
                {date === peak ? (
                  <AppText variant="caption" weight="semibold" align="center" style={styles.peak}>
                    {String(most)}
                  </AppText>
                ) : null}
                {day ? <View style={day.flashes > 0 ? [styles.column, { height: (day.flashes / top) * size.changeChart }] : styles.none} /> : null}
              </View>
            ))}
          </View>
        </View>
        <View style={styles.band} aria-hidden importantForAccessibility="no-hide-descendants">
          <AppText variant="caption" weight="semibold" tone="secondary">
            {t.rows.sweats}
          </AppText>
          <View style={styles.row}>
            {shown.map(({ date, day }) => (
              <View key={date} style={styles.cell}>
                {day?.signs.includes('sweats') ? <Icon name="moon" tint={color.accent} small /> : null}
              </View>
            ))}
          </View>
        </View>
        <View style={styles.band} aria-hidden importantForAccessibility="no-hide-descendants">
          <AppText variant="caption" weight="semibold" tone="secondary">
            {t.rows.sleep}
          </AppText>
          <View style={styles.row}>
            {shown.map(({ date, sleep }) => {
              const side = size.changeDotLeast + step * ((sleep ?? 1) - 1);
              return <View key={date} style={styles.cell}>{sleep ? <View style={[styles.dot, { width: side, height: side }]} /> : null}</View>;
            })}
          </View>
        </View>
        <View style={styles.row} aria-hidden importantForAccessibility="no-hide-descendants">
          {shown.map(({ date }) => (
            <AppText key={date} variant="caption" weight="semibold" tone={date === today ? 'accent' : 'secondary'} align="center" style={styles.letter}>
              {copy.weekdays[isoWeekday(date) - 1].slice(0, 1)}
            </AppText>
          ))}
        </View>
        {/* One tall button a day, over all three rows. */}
        <View style={styles.taps}>
          {shown.map((s) => (
            <Pressable
              key={s.date}
              testID={`change-day-${s.date}`}
              accessibilityRole="button"
              accessibilityLabel={[words(s), hadWords(s)].filter(Boolean).join('. ')}
              accessibilityState={{ selected: picked === s.date }}
              aria-selected={picked === s.date}
              onPress={() => {
                playHaptic('select');
                setPicked(picked === s.date ? null : s.date);
              }}
              style={[styles.tap, picked === s.date ? styles.tapOn : null]}
            />
          ))}
        </View>
      </View>
      <View>
        <AppText variant="small" weight={one ? 'semibold' : undefined} tone={one ? 'default' : 'secondary'} testID="change-day-words">
          {one ? words(one) : `${t.tapDay} ${t.sleepKey}`}
        </AppText>
        {one && hadWords(one) ? (
          <AppText variant="small" tone="secondary">
            {hadWords(one)}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}

const styles = sheet(() => ({
  chart: { gap: spacing.md },
  band: { gap: spacing.xxs },
  row: { flexDirection: 'row' },
  /** Room over the highest column for its number. */
  columns: { height: size.changeChart + spacing.lg, borderBottomWidth: size.hairline, borderColor: color.border },
  columnCell: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  column: { width: size.changeColumn, borderTopLeftRadius: size.changeCorner, borderTopRightRadius: size.changeCorner, backgroundColor: color.accent },
  none: { width: size.changeColumn, height: size.changeNone, backgroundColor: color.track },
  peak: { alignSelf: 'stretch' },
  cell: { flex: 1, height: size.changeMark, alignItems: 'center', justifyContent: 'center' },
  dot: { borderRadius: radius.pill, backgroundColor: color.accent },
  letter: { flex: 1 },
  taps: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  tap: { flex: 1, borderRadius: size.changeCorner },
  tapOn: { backgroundColor: color.accentFaint },
}));
