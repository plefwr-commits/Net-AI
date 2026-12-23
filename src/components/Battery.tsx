// Stage 48: a recovery day's recharge battery. Three cells, left to right:
// a protein-packed meal (amber), fiber with a meal (bronze) and half the day's
// water (blue). Each cell fills like a charge bar when its part is done, one
// after another on first show. When all three are in, the rim and cap turn
// gold, a bolt lands on the cap, the battery pops and a gold glow breathes
// around it. With Reduce Motion the cells jump to their level and nothing
// pops or breathes.

import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { RECHARGE_PARTS, type RechargePart } from '@core/recovery.ts';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { Icon, type IconName } from './Icon.tsx';

export const RECHARGE_COLOR: Record<RechargePart, string> = colorMap(() => ({
  protein: color.rechargeProtein,
  fiber: color.rechargeFiber,
  water: color.rechargeWater,
}));
export const RECHARGE_ICON: Record<RechargePart, IconName> = {
  protein: 'barbell',
  fiber: 'leaf',
  water: 'water',
};
const outline = (name: IconName) => `${name}-outline` as IconName;

function Cell({ part, done, delayMs, fromEmpty }: { part: RechargePart; done: boolean; delayMs: number; fromEmpty: boolean }) {
  const reduceMotion = useReduceMotion();
  const [level] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : done ? 1 : 0));
  // Only the first fill waits its turn; a part done later fills right away.
  const first = useRef(true);
  useEffect(() => {
    const to = done ? 1 : 0;
    const delay = first.current ? delayMs : 0;
    first.current = false;
    if (reduceMotion) {
      level.setValue(to);
      return;
    }
    const fill = Animated.timing(level, { toValue: to, duration: duration.rechargeFill, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    fill.start();
    return () => fill.stop();
  }, [done, delayMs, reduceMotion, level]);
  const width = level.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const tint = RECHARGE_COLOR[part];
  return (
    <View style={styles.cell} testID={`recharge-cell-${part}`}>
      <Animated.View style={[styles.fill, { width, backgroundColor: tint }]} />
      <Icon name={done ? RECHARGE_ICON[part] : outline(RECHARGE_ICON[part])} tint={done ? color.onPrimary : tint} small />
    </View>
  );
}

export interface BatteryProps {
  done: readonly RechargePart[];
  full: boolean;
  /** Fill from empty on first show. */
  fromEmpty?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

export function Battery({ done, full, fromEmpty = false, accessibilityLabel, testID }: BatteryProps) {
  const reduceMotion = useReduceMotion();

  // Going full while on screen: a pop, then the glow breathing. Already full: just the glow.
  const wasFull = useRef(full);
  const [pop] = useState(() => new Animated.Value(full || reduceMotion ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(full ? 1 : 0));
  useEffect(() => {
    const before = wasFull.current;
    wasFull.current = full;
    if (!full) {
      pop.setValue(0);
      glow.setValue(0);
      return;
    }
    if (reduceMotion) {
      pop.setValue(1);
      glow.setValue(1);
      return;
    }
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: opacity.muted, duration: duration.shieldGlow, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: duration.shieldGlow, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const show = before
      ? breathe
      : Animated.sequence([
          Animated.delay(duration.rechargeFill),
          Animated.parallel([
            Animated.timing(glow, { toValue: 1, duration: duration.rechargeFill, useNativeDriver: true }),
            Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
          ]),
          breathe,
        ]);
    show.start();
    return () => show.stop();
  }, [full, reduceMotion, pop, glow]);

  const bounce = pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, size.shieldPopScale, 1] });
  const boltScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const rim = full ? color.rechargeFull : color.rechargeRim;

  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.wrap, full && !reduceMotion ? { transform: [{ scale: bounce }] } : null]}
    >
      {full ? <Animated.View pointerEvents="none" style={[styles.glow, { opacity: glow }]} testID={testID ? `${testID}-glow` : undefined} /> : null}
      <View style={[styles.body, { borderColor: rim }]}>
        {RECHARGE_PARTS.map((part, i) => (
          <Cell key={part} part={part} done={done.includes(part)} delayMs={i * duration.rechargeStagger} fromEmpty={fromEmpty} />
        ))}
      </View>
      <View style={[styles.cap, { backgroundColor: rim }]} />
      {full ? (
        <Animated.View style={[styles.bolt, { transform: [{ scale: boltScale }] }]} testID={testID ? `${testID}-bolt` : undefined}>
          <Icon name="flash" tint={color.onPrimary} small />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = sheet(() => ({
  wrap: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  glow: {
    position: 'absolute',
    top: -spacing.xs,
    bottom: -spacing.xs,
    left: -spacing.xs,
    right: -spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: color.rechargeGlow,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xxs,
    padding: spacing.xxs,
    borderRadius: radius.md,
    borderWidth: size.rechargeRim,
    backgroundColor: color.surface,
  },
  cell: {
    flex: 1,
    height: size.rechargeCell,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: color.rechargeTrack,
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  cap: {
    width: size.rechargeCapWidth,
    height: size.rechargeCapHeight,
    borderTopRightRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
  },
  bolt: {
    position: 'absolute',
    right: -spacing.sm,
    width: size.iconMd,
    height: size.iconMd,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.rechargeFull,
  },
}));
