// A spinning wheel of choices (Stage 10): flick it, it snaps to a row under the
// glowing band, with a haptic tick on each row. Tapping a row picks it too, which
// is also how the row it opened on is chosen. Screen readers get it as an
// adjustable control.

import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';

import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export interface WheelItem {
  value: string;
  label: string;
}

export interface WheelPickerProps {
  testID: string;
  items: readonly WheelItem[];
  /** The row under the band. */
  value: string;
  onChange: (value: string) => void;
  /** Dimmed until something is picked. */
  picked: boolean;
  accessibilityLabel: string;
}

const PAD = ((size.wheelVisible - 1) / 2) * size.wheelItem;

export function WheelPicker({ testID, items, value, onChange, picked, accessibilityLabel }: WheelPickerProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [laidOut, setLaidOut] = useState(false);
  const reported = useRef<string | null>(null);
  // Where the wheel is moving by itself, and until when. The rows it passes on
  // the way are not the person's choice, so none of them is reported.
  const aim = useRef(0);
  const ownUntil = useRef(0);
  const index = Math.max(0, items.findIndex((i) => i.value === value));

  // The first time, the wheel is already on its row when you see it. After that
  // it glides to a value set from outside (the day, when a month is shorter).
  useEffect(() => {
    if (!laidOut || items[index]?.value === reported.current) return;
    const placing = reported.current === null;
    aim.current = index * size.wheelItem;
    ownUntil.current = Date.now() + (placing ? duration.rulerSettle : duration.rulerGlide);
    reported.current = items[index]?.value ?? null;
    scroll.current?.scrollTo({ y: aim.current, animated: !placing && picked });
  }, [index, items, laidOut, picked]);

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { y } = event.nativeEvent.contentOffset;
    const landed = Math.abs(y - aim.current) < 1;
    if (Date.now() < ownUntil.current) {
      if (!landed) return;
      ownUntil.current = 0;
    }
    const i = Math.min(items.length - 1, Math.max(0, Math.round(y / size.wheelItem)));
    const next = items[i].value;
    // Resting where it put itself is nobody's choice, so a wheel no one has touched stays dimmed.
    if (next === reported.current && (picked || landed)) return;
    reported.current = next;
    playHaptic('tick');
    onChange(next);
  }

  function step(by: number) {
    const i = Math.min(items.length - 1, Math.max(0, index + by));
    playHaptic('tick');
    onChange(items[i].value);
  }

  return (
    <View
      style={styles.wrap}
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: picked ? (items[index]?.label ?? '') : '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={() => setLaidOut(true)}
    >
      <View pointerEvents="none" style={styles.band} />
      <ScrollView
        ref={scroll}
        testID={`${testID}-wheel`}
        showsVerticalScrollIndicator={false}
        snapToInterval={size.wheelItem}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        // A finger on the wheel always wins over the wheel's own glide.
        onScrollBeginDrag={() => {
          ownUntil.current = 0;
        }}
        nestedScrollEnabled
        contentContainerStyle={styles.content}
      >
        {items.map((item, i) => {
          const away = Math.abs(i - index);
          return (
            <Pressable
              key={item.value}
              testID={`${testID}-${item.value}`}
              focusable={false}
              onPress={() => {
                playHaptic('tick');
                onChange(item.value);
              }}
              style={styles.row}
            >
              <AppText
                variant={away === 0 ? 'title' : 'body'}
                weight={away === 0 ? 'bold' : 'medium'}
                tone={away === 0 && picked ? 'default' : 'muted'}
                style={{ opacity: away === 0 ? opacity.full : away === 1 ? opacity.muted : opacity.hairline }}
              >
                {item.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { flex: 1, height: size.wheelItem * size.wheelVisible, overflow: 'hidden' },
  content: { paddingVertical: PAD },
  row: { height: size.wheelItem, alignItems: 'center', justifyContent: 'center' },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: PAD,
    height: size.wheelItem,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.accentSoft,
  },
}));
