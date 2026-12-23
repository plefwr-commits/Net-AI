// The Pace Dial: drag (or tap) between Relaxed, Steady and Fast. A light tick
// on each new position. Steady has a soft stone fill and "Recommended"; Fast
// never glows and gets nothing extra. With Reduce Motion the thumb jumps.

import { useEffect, useState } from 'react';
import { Animated, type LayoutChangeEvent, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { PACES } from '@core/pace.ts';
import type { Pace } from '@core/types.ts';

import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

const LAST = PACES.length - 1;

/** The track's state lives outside React: it follows the finger frame by frame. */
function createDial(initial: number) {
  const thumbX = new Animated.Value(0);
  let width = 0;
  let index = initial;
  let startX = 0;
  let disabled = false;
  let reduceMotion = false;
  let onChange: (pace: Pace) => void = () => {};

  const step = () => (width - size.paceThumb) / LAST;
  const xFor = (i: number) => i * step();
  const nearest = (x: number) => Math.max(0, Math.min(LAST, Math.round(x / Math.max(step(), 1))));

  const moveTo = (i: number, animate: boolean) => {
    if (width === 0) return;
    if (!animate || reduceMotion) thumbX.setValue(xFor(i));
    else Animated.timing(thumbX, { toValue: xFor(i), duration: duration.paceSnap, useNativeDriver: true }).start();
  };

  const pick = (i: number) => {
    if (i === index) return;
    index = i;
    playHaptic('paceTick');
    onChange(PACES[i]);
  };

  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => !disabled,
    onMoveShouldSetPanResponder: () => !disabled,
    onPanResponderGrant: (e) => {
      startX = e.nativeEvent.locationX - size.paceThumb / 2;
      thumbX.setValue(Math.max(0, Math.min(width - size.paceThumb, startX)));
      pick(nearest(startX));
    },
    onPanResponderMove: (_e, g) => {
      const x = Math.max(0, Math.min(width - size.paceThumb, startX + g.dx));
      thumbX.setValue(x);
      pick(nearest(x));
    },
    onPanResponderRelease: () => moveTo(index, true),
    onPanResponderTerminate: () => moveTo(index, true),
  });

  return {
    thumbX,
    responder,
    setWidth(w: number) {
      width = w;
      moveTo(index, false);
    },
    sync(next: { index: number; disabled: boolean; reduceMotion: boolean; onChange: (pace: Pace) => void }) {
      disabled = next.disabled;
      reduceMotion = next.reduceMotion;
      onChange = next.onChange;
      if (next.index !== index) {
        index = next.index;
        moveTo(index, true);
      }
    },
  };
}

export interface PaceDialProps {
  value: Pace;
  onChange: (pace: Pace) => void;
  disabled?: boolean;
  testID?: string;
}

export function PaceDial({ value, onChange, disabled = false, testID }: PaceDialProps) {
  const reduceMotion = useReduceMotion();
  const index = PACES.indexOf(value);
  const [dial] = useState(() => createDial(index));

  useEffect(() => {
    dial.sync({ index, disabled, reduceMotion, onChange });
  });

  const choose = (pace: Pace) => {
    if (disabled || pace === value) return;
    playHaptic('paceTick');
    onChange(pace);
  };

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={copy.pace.paceLabel}
      accessibilityValue={{ text: copy.pace.names[value] }}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        const next = index + (event.nativeEvent.actionName === 'increment' ? 1 : -1);
        if (next >= 0 && next <= LAST) choose(PACES[next]);
      }}
      style={[styles.wrap, { opacity: disabled ? opacity.muted : opacity.full }]}
    >
      <View style={styles.track} onLayout={(e: LayoutChangeEvent) => dial.setWidth(e.nativeEvent.layout.width)} {...dial.responder.panHandlers}>
        <View pointerEvents="none" style={styles.line} />
        <View pointerEvents="none" style={styles.stops}>
          {PACES.map((pace) => (
            <View key={pace} style={styles.stopCell}>
              {pace === 'steady' ? <View style={styles.glow} /> : null}
              <View style={styles.stop} />
            </View>
          ))}
        </View>
        <Animated.View pointerEvents="none" style={[styles.thumb, { transform: [{ translateX: dial.thumbX }] }]} />
      </View>
      <View style={styles.labels}>
        {PACES.map((pace, i) => {
          const selected = pace === value;
          // The end labels sit flush with the end stops.
          const align = i === 0 ? 'left' : i === LAST ? 'right' : 'center';
          return (
            <Pressable
              key={pace}
              testID={`pace-${pace}`}
              onPress={() => choose(pace)}
              disabled={disabled}
              hitSlop={size.hitSlop}
              style={[styles.label, i === 0 ? styles.labelStart : i === LAST ? styles.labelEnd : null]}
            >
              <AppText variant="small" weight={selected ? 'semibold' : 'medium'} tone={selected ? 'default' : 'muted'} align={align}>
                {copy.pace.names[pace]}
              </AppText>
              {pace === 'steady' ? (
                <AppText variant="caption" tone="accent" align="center">
                  {copy.pace.recommended}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.sm },
  track: { height: size.paceGlow, justifyContent: 'center' },
  line: {
    position: 'absolute',
    left: size.paceThumb / 2,
    right: size.paceThumb / 2,
    height: size.paceTrack,
    borderRadius: radius.pill,
    backgroundColor: color.border,
  },
  stops: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stopCell: { width: size.paceThumb, alignItems: 'center', justifyContent: 'center' },
  stop: { width: size.paceStop, height: size.paceStop, borderRadius: radius.pill, backgroundColor: color.border },
  glow: { position: 'absolute', width: size.paceGlow, height: size.paceGlow, borderRadius: radius.pill, backgroundColor: color.accentSoft },
  thumb: {
    position: 'absolute',
    left: 0,
    width: size.paceThumb,
    height: size.paceThumb,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { flex: 1, alignItems: 'center', gap: spacing.xxs },
  labelStart: { alignItems: 'flex-start' },
  labelEnd: { alignItems: 'flex-end' },
}));
