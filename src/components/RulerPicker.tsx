// A number you pick by dragging a ruler under a fixed needle (Stage 10), with a
// haptic tick on every notch and a big number above it. − and + nudge it by one,
// and screen readers get it as an adjustable control. Until the ruler is first
// moved, nothing is picked: the number shows dimmed where the ruler starts, and
// a tap on it says that one is right.

import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';

import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing, withOpacity } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Icon } from './Icon.tsx';

export interface RulerPickerProps {
  testID: string;
  value: number | null;
  min: number;
  max: number;
  /** Where the ruler sits before the first pick. */
  start: number;
  onChange: (value: number) => void;
  /** The big number, e.g. 5'7" or 154. */
  format: (value: number) => string;
  /** A tick's label every `labelEvery` steps. */
  tickLabel?: (value: number) => string;
  unit?: string;
  labelEvery?: number;
  accessibilityLabel: string;
  hint?: string;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function RulerPicker({
  testID,
  value,
  min,
  max,
  start,
  onChange,
  format,
  tickLabel = String,
  unit,
  labelEvery = 10,
  accessibilityLabel,
  hint,
}: RulerPickerProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const reported = useRef<number | null>(null);
  // Where the ruler is moving by itself, and until when. The notches it passes
  // on the way are not the person's choice, so none of them is reported.
  const aim = useRef(0);
  const ownUntil = useRef(0);
  // The width it was last placed at: a first layout (or a new width) always places it, without animating.
  const placedAt = useRef(0);
  const shown = value ?? start;

  // Follows a value set from outside (−/+, a unit switch), and places the ruler on
  // its value when it first lays out, even when that value was already set (Plan).
  useEffect(() => {
    if (width === 0) return;
    const placing = placedAt.current !== width;
    if (!placing && shown === reported.current) return;
    aim.current = (shown - min) * size.rulerTick;
    ownUntil.current = Date.now() + (placing ? duration.rulerSettle : duration.rulerGlide);
    reported.current = shown;
    placedAt.current = width;
    scroll.current?.scrollTo({ x: aim.current, animated: !placing && value !== null });
  }, [shown, width, min, value]);

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { x } = event.nativeEvent.contentOffset;
    const landed = Math.abs(x - aim.current) < 1;
    if (Date.now() < ownUntil.current) {
      if (!landed) return;
      ownUntil.current = 0;
    }
    const next = clamp(Math.round(x / size.rulerTick) + min, min, max);
    // Resting where it put itself is nobody's choice, so a ruler no one has touched stays dimmed.
    if (next === reported.current && (value !== null || landed)) return;
    reported.current = next;
    if (next !== value) {
      playHaptic('tick');
      onChange(next);
    }
  }

  function nudge(by: number) {
    const next = clamp(shown + by, min, max);
    playHaptic('tick');
    onChange(next);
  }

  function pick() {
    playHaptic('tick');
    onChange(shown);
  }

  const ticks = [];
  for (let v = min; v <= max; v++) {
    const major = v % labelEvery === 0;
    const mid = !major && labelEvery % 2 === 0 && v % (labelEvery / 2) === 0;
    ticks.push(
      <View key={v} style={styles.cell}>
        <View style={[styles.tick, major ? styles.major : mid ? styles.mid : styles.minor]} />
        {major ? (
          <AppText variant="caption" weight="semibold" tone="secondary" style={styles.label}>
            {tickLabel(v)}
          </AppText>
        ) : null}
      </View>,
    );
  }

  return (
    <View
      style={styles.wrap}
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: value === null ? '' : `${format(value)}${unit ? ` ${unit}` : ''}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, ...(value === null ? [{ name: 'activate' }] : [])]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'activate' ? pick() : nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1))}
    >
      <View style={styles.readout}>
        <Pressable testID={`${testID}-minus`} onPress={() => nudge(-1)} style={styles.nudge} hitSlop={size.hitSlop}>
          <Icon name="remove" tint={color.accent} />
        </Pressable>
        <Pressable testID={`${testID}-pick`} disabled={value !== null} onPress={pick} hitSlop={size.hitSlop} style={({ pressed }) => [styles.number, { opacity: pressed ? opacity.pressed : opacity.full }]}>
          <AppText variant="display" weight="bold" tone={value === null ? 'muted' : 'default'} testID={`${testID}-value`}>
            {format(shown)}
          </AppText>
          {unit ? (
            <AppText variant="title" weight="bold" tone="accent">
              {unit}
            </AppText>
          ) : null}
        </Pressable>
        <Pressable testID={`${testID}-plus`} onPress={() => nudge(1)} style={styles.nudge} hitSlop={size.hitSlop}>
          <Icon name="add" tint={color.accent} />
        </Pressable>
      </View>
      {hint && value === null ? (
        <AppText variant="small" tone="secondary" align="center">
          {hint}
        </AppText>
      ) : null}
      <View style={styles.ruler} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <ScrollView
          ref={scroll}
          testID={`${testID}-ruler`}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={size.rulerTick}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          // A finger on the ruler always wins over the ruler's own glide.
          onScrollBeginDrag={() => {
            ownUntil.current = 0;
          }}
          contentContainerStyle={[styles.strip, { paddingHorizontal: width / 2 }]}
        >
          {ticks}
        </ScrollView>
        <LinearGradient pointerEvents="none" colors={[color.surface, withOpacity(color.surface, 0)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fade, styles.fadeLeft]} />
        <LinearGradient pointerEvents="none" colors={[withOpacity(color.surface, 0), color.surface]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fade, styles.fadeRight]} />
        <View pointerEvents="none" style={styles.needle} />
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.sm },
  readout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  nudge: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruler: {
    height: size.rulerHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  strip: { alignItems: 'flex-start' },
  cell: { width: size.rulerTick, height: size.rulerHeight, alignItems: 'flex-start', overflow: 'visible' },
  tick: { width: size.borderWidth, borderRadius: radius.pill, backgroundColor: color.textMuted },
  major: { height: size.rulerMajor, backgroundColor: color.text },
  mid: { height: size.rulerMid },
  minor: { height: size.rulerMinor, opacity: opacity.muted },
  label: { position: 'absolute', top: size.rulerMajor + spacing.xxs, left: -size.rulerTick * 4, width: size.rulerTick * 8, textAlign: 'center' },
  fade: { position: 'absolute', top: 0, bottom: 0, width: size.rulerTick * 6 },
  fadeLeft: { left: 0 },
  fadeRight: { right: 0 },
  needle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: size.rulerNeedle,
    marginLeft: -size.rulerNeedle / 2,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
    shadowColor: color.accent,
    shadowOpacity: opacity.full,
    shadowRadius: spacing.sm,
    shadowOffset: { width: 0, height: 0 },
  },
}));
