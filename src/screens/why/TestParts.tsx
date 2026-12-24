// Pieces of "Test this for 7 days": the line about the test that's going (on
// Today and on "Why do I feel like this?"), the week as seven faces, and the
// answer's chart. The chart shows her own check-ins as dots, with a line for each
// side's average, so she sees the days it was worked out from.

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { isoWeekday } from '@core/days.ts';
import type { FeelGoodDim } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';
import { CHANGES, type ChangeKey, TEST_DAYS, type TestDay, type TestNow, type TestResult, type TestSide } from '@core/weekTest.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FeelFace } from '@/components/FeelFace.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { SignChip } from '@/screens/cycle/CycleParts.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { tickDay } from '@/why/weekTests.ts';

const t = copy.weekTest;

export const CHANGE_ICON: Record<ChangeKey, IconName> = {
  bedEarly: 'bed-outline',
  phoneAway: 'phone-portrait-outline',
  coolRoom: 'snow-outline',
  noAlcohol: 'wine-outline',
  lastCoffee: 'cafe-outline',
  rest: 'moon-outline',
  steady: 'time-outline',
  proteinFirst: 'egg-outline',
  smallMeals: 'restaurant-outline',
  sitDown: 'restaurant-outline',
  water: 'water-outline',
  fiber: 'leaf-outline',
  mild: 'flame-outline',
  breathe: 'flower-outline',
  walk: 'walk-outline',
  askHelp: 'people-outline',
  decaf: 'cafe-outline',
};

export function openTest(from?: { feel: FeelGoodDim; clue?: string }) {
  playHaptic('select');
  router.push(from ? { pathname: '/seven-days', params: from } : '/seven-days');
}

/** Where the test is, in a few words. */
export function testStatus(now: TestNow): string {
  if (now.state === 'ready') return t.ready;
  if (now.state === 'normal') return t.normalTitle;
  if (now.state === 'soon') return t.starts[CHANGES[now.test.change]];
  return t.dayOf(now.day, TEST_DAYS);
}

/** Today's tick. What the phone could tell from her log is ticked already, and she has the last word. */
export function TickChip({ now, today, testID }: { now: TestNow; today: LocalDate; testID: string }) {
  const day = now.days.find((d) => d.when === 'today');
  if (!day) return null;
  return (
    <View style={styles.tick}>
      <SignChip
        testID={testID}
        label={t.did[CHANGES[now.test.change]]}
        on={day.did}
        onPress={() => {
          playHaptic(day.did ? 'select' : 'milestone');
          void tickDay(today, !day.did);
        }}
      />
      {day.did && day.logged ? (
        <AppText variant="small" tone="secondary" testID={`${testID}-logged`}>
          {t.logged}
        </AppText>
      ) : null}
    </View>
  );
}

/** The test that's going, inside a card: which day it is, the change, and today's tick. */
export function TestLine({ now, today, first = false }: { now: TestNow; today: LocalDate; /** On its own in a card, with nothing above it. */ first?: boolean }) {
  const ready = now.state === 'ready';
  return (
    <View style={[styles.line, first ? null : styles.ruled]} testID="week-test">
      <Pressable
        testID="week-test-open"
        accessibilityRole="button"
        accessibilityHint={t.open}
        onPress={() => openTest()}
        style={({ pressed }) => [styles.head, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="accent" testID="week-test-status">
            {testStatus(now)}
          </AppText>
          <AppText weight="semibold" testID="week-test-change">
            {t.changes[now.test.change].title}
          </AppText>
          {now.state === 'normal' || ready ? (
            <AppText variant="small" tone="secondary">
              {ready ? t.readyLine : t.normalLine(now.need)}
            </AppText>
          ) : null}
        </View>
        {ready ? null : <Icon name="chevron-forward" tint={color.textMuted} small />}
      </Pressable>
      {now.state === 'on' ? <TickChip now={now} today={today} testID="week-test-did" /> : null}
      {ready ? <SecondaryButton testID="week-test-see" label={t.see} onPress={() => openTest()} /> : null}
    </View>
  );
}

function dayLabel(day: TestDay, dim: FeelGoodDim): string {
  const words = t.dayWords;
  const felt = day.level ? copy.feelGood.levels[dim][day.level - 1] : day.when === 'ahead' ? words.ahead : words.noAnswer;
  return t.dayLabel(copy.weekdays[isoWeekday(day.date) - 1], felt, day.did ? words.done : words.not);
}

/** The seven days: how each one felt, and whether she did it. A day gone by can still be ticked. */
export function TestWeek({ now }: { now: TestNow }) {
  return (
    <View style={styles.week} testID="seven-days-week" accessibilityLabel={t.weekLabel}>
      {now.days.map((day) => {
        const ahead = day.when === 'ahead';
        return (
          <Pressable
            key={day.date}
            testID={`seven-days-day-${day.n}`}
            accessibilityRole="checkbox"
            accessibilityLabel={dayLabel(day, now.test.dim)}
            accessibilityState={{ checked: day.did, disabled: ahead }}
            aria-checked={day.did}
            aria-disabled={ahead}
            disabled={ahead}
            onPress={() => {
              playHaptic('select');
              void tickDay(day.date, !day.did);
            }}
            style={({ pressed }) => [styles.day, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <AppText variant="caption" weight={day.when === 'today' ? 'bold' : 'semibold'} tone={day.when === 'today' ? 'accent' : 'secondary'}>
              {copy.weekdays[isoWeekday(day.date) - 1].slice(0, 1)}
            </AppText>
            {day.level ? <FeelFace level={day.level} side={size.testFace} picked={day.when === 'today'} /> : <View style={[styles.noFace, day.when === 'today' ? styles.noFaceToday : null]} />}
            <View style={styles.mark}>{day.did ? <Icon name="checkmark-circle" tint={color.accent} small /> : <View style={[styles.open, ahead ? styles.ahead : null]} />}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

const REACH = size.testChart - size.testDot;
/** How far up the chart a level sits (1 at the bottom, 5 at the top). */
const upTo = (level: number) => ((level - 1) / 4) * REACH;

function Side({ side, strong, name }: { side: TestSide; strong: boolean; name: string }) {
  const levels = new Map(side.felt.map((f) => [f.at, f.level]));
  return (
    <View style={{ flex: side.of }}>
      <View style={styles.plot}>
        {side.average === null ? null : <View style={[styles.average, strong ? styles.averageStrong : null, { bottom: upTo(side.average) + (size.testDot - size.borderWidth) / 2 }]} />}
        {Array.from({ length: side.of }, (_, at) => {
          const level = levels.get(at);
          return (
            <View key={at} style={styles.column}>
              {level === undefined ? null : <View style={[styles.dot, strong ? styles.dotStrong : null, { bottom: upTo(level) }]} />}
            </View>
          );
        })}
      </View>
      <AppText variant="caption" weight="semibold" tone={strong ? 'accent' : 'secondary'}>
        {name}
      </AppText>
      <AppText variant="small" weight="semibold">
        {side.average === null ? t.noAverage : t.average(String(side.average))}
      </AppText>
    </View>
  );
}

/** Her check-ins before the test and on it, side by side. */
export function BeforeAfter({ result, dim, drawn = false }: { result: TestResult; dim: FeelGoodDim; /** Draw the 7 days in after the days before. */ drawn?: boolean }) {
  const { before, during } = result;
  const said = (side: TestSide) => (side.average === null ? t.noAverage : t.average(String(side.average)));
  const after = <Side side={during} strong name={t.during(during.of)} />;
  return (
    <View style={styles.chart} testID="seven-days-chart" accessible accessibilityRole="image" accessibilityLabel={t.chartLabel(copy.feelGood.dims[dim], said(before), said(during))}>
      <View style={styles.axis}>
        <FeelFace level={5} side={size.testAxisFace} />
        <FeelFace level={1} side={size.testAxisFace} />
      </View>
      <View style={styles.sides}>
        <Side side={before} strong={false} name={t.before} />
        <View style={styles.split} />
        {drawn ? (
          <FadeIn delayMs={duration.normal} style={{ flex: during.of }}>
            <View style={styles.row}>{after}</View>
          </FadeIn>
        ) : (
          after
        )}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  line: { gap: spacing.sm },
  ruled: { paddingTop: spacing.md, borderTopWidth: size.hairline, borderTopColor: color.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin },
  tick: { alignItems: 'flex-start', gap: spacing.xs },
  week: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs, minHeight: size.touchMin },
  noFace: { width: size.testFace, height: size.testFace, borderRadius: radius.pill, borderWidth: size.hairline, borderColor: color.borderStrong, borderStyle: 'dashed' },
  noFaceToday: { borderColor: color.accent },
  mark: { height: size.iconSm, alignItems: 'center', justifyContent: 'center' },
  open: { width: size.labBubbleDot, height: size.labBubbleDot, borderRadius: radius.pill, backgroundColor: color.borderStrong },
  ahead: { backgroundColor: color.track },
  chart: { flexDirection: 'row', gap: spacing.sm },
  axis: { height: size.testChart, justifyContent: 'space-between' },
  sides: { flex: 1, flexDirection: 'row' },
  split: { width: size.hairline, height: size.testChart, marginHorizontal: spacing.sm, backgroundColor: color.borderStrong },
  plot: { flexDirection: 'row', height: size.testChart, marginBottom: spacing.xs },
  column: { flex: 1, alignItems: 'center' },
  dot: { position: 'absolute', width: size.testDot, height: size.testDot, borderRadius: radius.pill, backgroundColor: color.textMuted },
  dotStrong: { backgroundColor: color.accent },
  average: { position: 'absolute', left: 0, right: 0, height: size.borderWidth, borderRadius: radius.pill, backgroundColor: color.borderStrong },
  averageStrong: { backgroundColor: color.borderGold },
}));
