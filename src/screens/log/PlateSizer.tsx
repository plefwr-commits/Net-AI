// "Is the size right?" for a scanned meal: smaller on one side, bigger on the
// other, and between them the plate itself, which grows and shrinks with every
// tap. Its area follows the size, so twice the size looks like twice the food.

import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { nextSize, type PlateSize, SIZE_NAMES, SIZE_STEPS } from '@core/scanFixes.ts';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

function Plate({ name, grow }: { name: string; grow: number }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(grow));
  useEffect(() => {
    if (reduceMotion) scale.setValue(grow);
    else Animated.spring(scale, { toValue: grow, friction: 5, tension: 160, useNativeDriver: true }).start();
  }, [grow, reduceMotion, scale]);
  return (
    <View style={styles.stage}>
      <Animated.View style={[styles.plate, { transform: [{ scale }] }]}>
        <View style={styles.well}>
          <FoodArt name={foodArtFor(name)} width={size.plateArt} />
        </View>
      </Animated.View>
    </View>
  );
}

function Step({ testID, icon, label, off, onPress }: { testID: string; icon: 'add' | 'remove'; label: string; off: boolean; onPress: () => void }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.step, { opacity: off ? opacity.soft : pressed ? opacity.pressed : opacity.full }]}
    >
      <View style={styles.round}>
        <Icon name={icon} tint={color.accent} />
      </View>
      <AppText variant="small" weight="semibold" align="center" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function PlateSizer({ name, size: now, onChange }: { name: string; size: PlateSize; onChange: (size: PlateSize) => void }) {
  function step(by: 1 | -1) {
    playHaptic('select');
    onChange(nextSize(now, by));
  }
  return (
    <Card style={styles.card}>
      <AppText variant="small" weight="semibold" align="center">
        {copy.scan.sizeTitle}
      </AppText>
      <View style={styles.row}>
        <Step testID="size-smaller" icon="remove" label={copy.scan.smaller} off={now === SIZE_STEPS[0]} onPress={() => step(-1)} />
        <Plate name={name} grow={Math.sqrt(now)} />
        <Step testID="size-bigger" icon="add" label={copy.scan.bigger} off={now === SIZE_STEPS[SIZE_STEPS.length - 1]} onPress={() => step(1)} />
      </View>
      <AppText variant="small" tone="secondary" align="center" accessibilityLiveRegion="polite" testID="size-now">
        {copy.scan.sizeNow[SIZE_NAMES[now]]}
      </AppText>
    </Card>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.xs, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  step: { flex: 1, alignItems: 'center', gap: spacing.xs, minHeight: size.touchMin },
  round: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceRaised,
    borderWidth: size.hairline,
    borderColor: color.border,
  },
  /** Room for the plate at twice the size. */
  stage: { width: size.plateStage, height: size.plateStage, alignItems: 'center', justifyContent: 'center' },
  plate: {
    width: size.plate,
    height: size.plate,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
  },
  well: {
    width: size.plateWell,
    height: size.plateWell,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceRaised,
  },
}));
