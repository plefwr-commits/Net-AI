// Stage 51: the report, live, as a little sheet of paper that floats with a
// slight tilt. Its tiles pop when a number changes, its bars spring up, and
// each part slides in as it's added. Making it, the sheet prints out of a
// glowing slot, line by line, and a "Ready" stamp lands on it. With Reduce
// Motion on, nothing floats, springs or slides.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import type { ReportPart } from '@core/careReport.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { ReportTile, TileTone } from '@/report/reportView.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export const PART_ICON: Record<ReportPart, IconName> = {
  grams: 'nutrition',
  calories: 'flame',
  plants: 'leaf',
  rhythm: 'time',
  sleep: 'moon',
  feel: 'happy',
  fullness: 'restaurant',
  moves: 'walk',
  foods: 'list',
  glp1: 'shield-checkmark',
  days: 'calendar',
};

export const PART_TONE: Record<ReportPart, string> = colorMap(() => ({
  grams: color.printProtein,
  calories: color.printEnergy,
  plants: color.printPlant,
  rhythm: color.printAccent,
  sleep: color.printSleep,
  feel: color.printEnergy,
  fullness: color.printMood,
  moves: color.printAccent,
  foods: color.printAccent,
  glp1: color.printSleep,
  days: color.printInkSoft,
}));

const TILE_TONE: Record<TileTone, string> = colorMap(() => ({
  ink: color.printInk,
  protein: color.printProtein,
  fiber: color.printFiber,
  plant: color.printPlant,
  sleep: color.printSleep,
  energy: color.printEnergy,
  mood: color.printMood,
  move: color.printAccent,
}));

/** A value that pops a little whenever it changes. */
function PopValue({ value, tone, testID }: { value: string; tone: string; testID: string }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (reduceMotion) return;
    scale.setValue(size.reportPop);
    const anim = Animated.spring(scale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, scale, value]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <AppText variant="bodyLarge" weight="semibold" style={{ color: tone }} testID={testID}>
        {value}
      </AppText>
    </Animated.View>
  );
}

/** One bar of the mini chart, springing to its height. */
function Bar({ ratio, tone, index }: { ratio: number | null; tone: string; index: number }) {
  const reduceMotion = useReduceMotion();
  const target = ratio === null ? 0 : Math.max(0.06, Math.min(1, ratio));
  const [height] = useState(() => new Animated.Value(reduceMotion ? target : 0));
  useEffect(() => {
    if (reduceMotion) {
      height.setValue(target);
      return;
    }
    const anim = Animated.spring(height, { toValue: target, delay: index * duration.reportBarStagger, friction: 6, tension: 90, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [height, index, reduceMotion, target]);
  return (
    <View style={styles.barSlot}>
      {ratio === null ? <View style={styles.barStub} /> : null}
      <Animated.View
        style={[
          styles.bar,
          { backgroundColor: tone, height: height.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
        ]}
      />
    </View>
  );
}

/** A part as a heading and two lines of "text", sliding in when it's added. */
function PartRow({ part, index }: { part: ReportPart; index: number }) {
  const reduceMotion = useReduceMotion();
  const [enter] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.timing(enter, { toValue: 1, duration: duration.reportPart, delay: Math.min(index, 4) * duration.weekNodeStagger, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [enter, index, reduceMotion]);
  const tone = PART_TONE[part];
  return (
    <Animated.View
      testID={`report-paper-part-${part}`}
      style={[styles.partRow, { opacity: enter, transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [spacing.xl, 0] }) }] }]}
    >
      <View style={[styles.partIcon, { backgroundColor: tone }]}>
        <Icon name={PART_ICON[part]} tint={color.printPaper} small />
      </View>
      <View style={styles.flex}>
        <AppText variant="caption" weight="semibold" style={styles.ink}>
          {copy.report.parts[part]}
        </AppText>
        <View style={[styles.line, styles.lineLong]} />
        <View style={[styles.line, index % 2 === 0 ? styles.lineMid : styles.lineShort]} />
      </View>
    </Animated.View>
  );
}

/** What's happening as it prints, a step at a time (fresh each time it prints). */
function PrintSteps() {
  const steps = copy.report.makingSteps;
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      playHaptic('tick');
      setStep((s) => Math.min(s + 1, steps.length - 1));
    }, duration.reportPrintStep);
    return () => clearInterval(timer);
  }, [steps.length]);
  return (
    <View style={styles.stepRow} accessibilityLiveRegion="polite">
      <Icon name="print" tint={color.accent} small />
      <AppText variant="small" weight="semibold" tone="accent" testID="report-step">
        {steps[step]}
      </AppText>
    </View>
  );
}

export interface ReportPaperProps {
  tiles: readonly ReportTile[];
  forLine: string;
  rangeLine: string;
  /** The mini chart: each day's height from 0 to 1, or null for a day with nothing. */
  bars: readonly (number | null)[];
  barTone: string;
  parts: readonly ReportPart[];
  /** A report is printing right now. */
  printing: boolean;
  /** The report is made: the stamp lands. */
  ready: boolean;
}

export function ReportPaper({ tiles, forLine, rangeLine, bars, barTone, parts, printing, ready }: ReportPaperProps) {
  const reduceMotion = useReduceMotion();
  const [float] = useState(() => new Animated.Value(0));
  const [out] = useState(() => new Animated.Value(1));
  const [stamp] = useState(() => new Animated.Value(ready ? 1 : 0));
  const [paperHeight, setPaperHeight] = useState(0);
  const printMs = duration.reportPrintStep * copy.report.makingSteps.length;

  // The sheet floats gently while it waits.
  useEffect(() => {
    if (reduceMotion || printing) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: duration.reportFloat / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: duration.reportFloat / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float, printing, reduceMotion]);

  // Printing: the sheet comes out of the slot from the top.
  useEffect(() => {
    if (!printing) return;
    if (reduceMotion) {
      out.setValue(1);
      return;
    }
    out.setValue(0);
    const anim = Animated.timing(out, { toValue: 1, duration: printMs, easing: Easing.out(Easing.quad), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [out, printMs, printing, reduceMotion]);

  // The stamp lands once it's ready.
  useEffect(() => {
    if (!ready) {
      stamp.setValue(0);
      return;
    }
    if (reduceMotion) {
      stamp.setValue(1);
      return;
    }
    stamp.setValue(0);
    const anim = Animated.spring(stamp, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [ready, reduceMotion, stamp]);

  const lift = float.interpolate({ inputRange: [0, 1], outputRange: [0, -spacing.xs] });
  const printOffset = out.interpolate({ inputRange: [0, 1], outputRange: [-(paperHeight || size.reportChart * 4), 0] });

  return (
    <View style={styles.stage} testID="report-paper">
      <View style={[styles.slot, printing ? styles.slotOn : null]}>
        <LinearGradient colors={gradient.reportStamp} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.slotGlow, { opacity: printing ? opacity.full : opacity.soft }]} />
      </View>
      <View style={styles.clip}>
        <Animated.View
          onLayout={(e) => setPaperHeight(e.nativeEvent.layout.height)}
          style={[
            styles.paper,
            {
              transform: [
                { translateY: printing ? printOffset : lift },
                { rotate: printing || ready ? '0deg' : `${-size.reportTiltDeg}deg` },
              ],
            },
          ]}
        >
          <LinearGradient colors={gradient.printBand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.band} />
          <View style={styles.head}>
            <AppText variant="caption" weight="semibold" style={styles.brand}>
              {copy.report.brand}
            </AppText>
            <View style={styles.pdf}>
              <AppText variant="caption" weight="semibold" style={styles.pdfText}>
                {copy.report.pdf}
              </AppText>
            </View>
          </View>
          <AppText variant="bodyLarge" weight="semibold" style={styles.ink} testID="report-paper-title">
            {copy.report.docTitle}
          </AppText>
          <AppText variant="small" weight="semibold" style={styles.accent} testID="report-paper-for">
            {forLine}
          </AppText>
          <AppText variant="caption" style={styles.soft} testID="report-paper-range">
            {rangeLine}
          </AppText>
          <View style={styles.tiles}>
            {tiles.slice(0, 4).map((tile) => (
              <View key={tile.key} style={[styles.tile, { borderTopColor: TILE_TONE[tile.tone] }]} testID={`report-tile-${tile.key}`}>
                <AppText variant="caption" weight="semibold" style={styles.soft} numberOfLines={2}>
                  {tile.label}
                </AppText>
                <PopValue value={tile.value} tone={TILE_TONE[tile.tone]} testID={`report-tile-${tile.key}-value`} />
              </View>
            ))}
          </View>
          {bars.some((b) => b !== null) ? (
            <View style={styles.chart} accessible={false}>
              {bars.map((b, i) => (
                <Bar key={i} ratio={b} tone={barTone} index={i} />
              ))}
            </View>
          ) : null}
          <View style={styles.parts}>
            {parts.map((part, i) => (
              <PartRow key={part} part={part} index={i} />
            ))}
          </View>
          <Animated.View
            pointerEvents="none"
            testID={ready ? 'report-stamp' : undefined}
            style={[
              styles.stamp,
              {
                opacity: stamp,
                transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [size.burstScale, 1] }) }, { rotate: `${size.reportTiltDeg * 6}deg` }],
              },
            ]}
          >
            <LinearGradient colors={gradient.reportStamp} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stampInner}>
              <Icon name="checkmark" tint={color.onPrimary} big />
            </LinearGradient>
          </Animated.View>
        </Animated.View>
      </View>
      {printing ? <PrintSteps /> : null}
    </View>
  );
}

const styles = sheet(() => ({
  stage: { gap: spacing.xs },
  slot: {
    height: size.reportSlot,
    marginHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  slotOn: { backgroundColor: color.backgroundDeep },
  slotGlow: { height: size.reportLine / 2, marginHorizontal: spacing.lg, borderRadius: radius.pill },
  clip: { overflow: 'hidden', paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  paper: {
    gap: spacing.xs,
    padding: spacing.lg,
    paddingTop: spacing.md,
    borderRadius: radius.md,
    backgroundColor: color.printPaper,
    shadowColor: color.shadow,
    shadowOpacity: opacity.soft,
    shadowRadius: radius.md,
    shadowOffset: { width: 0, height: spacing.sm },
    elevation: spacing.sm,
    overflow: 'hidden',
  },
  band: { height: size.reportBand, borderRadius: radius.pill, marginBottom: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: color.printAccent, letterSpacing: spacing.xxs },
  pdf: { borderRadius: radius.sm, borderWidth: size.borderWidth, borderColor: color.printLine, paddingHorizontal: spacing.xs },
  pdfText: { color: color.printInkSoft },
  ink: { color: color.printInk },
  accent: { color: color.printAccent },
  soft: { color: color.printInkSoft },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: color.printTint,
    borderTopWidth: size.reportLine / 2,
  },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: size.reportChart, gap: spacing.xxs, marginTop: spacing.sm },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: radius.pill, maxWidth: size.reportBar * 2 },
  barStub: { height: spacing.xxs, borderRadius: radius.pill, backgroundColor: color.printLine },
  parts: { gap: spacing.sm, marginTop: spacing.sm },
  partRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  partIcon: { width: size.iconMd, height: size.iconMd, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: spacing.xxs },
  line: { height: size.reportLine, borderRadius: radius.pill, backgroundColor: color.printLine },
  lineLong: { width: '92%' },
  lineMid: { width: '70%' },
  lineShort: { width: '48%' },
  stamp: { position: 'absolute', top: spacing.xl, right: spacing.lg },
  stampInner: {
    width: size.reportStamp,
    height: size.reportStamp,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.unlockRim,
    borderColor: color.printPaper,
  },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
}));
