// Stage 53: Kitchens you love. A food passport: each kitchen is a tile with
// three dishes it is known for, and picking one slams a stamp onto it (a
// still stamp with Reduce Motion). The count above pops as stamps land, and a
// line below says whose dishes come first. Used on the last setup card and in
// Settings > Make it yours.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { KITCHENS, type Kitchen } from '@core/kitchens.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { kitchenList } from '@/profile/kitchens.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

function KitchenTile({ kitchen, on, onPress }: { kitchen: Kitchen; on: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [stamp] = useState(() => new Animated.Value(on ? 1 : 0));
  const [bounce] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on) {
      stamp.setValue(0);
      return;
    }
    if (reduceMotion) {
      stamp.setValue(1);
      return;
    }
    stamp.setValue(0);
    bounce.setValue(0.94);
    const anim = Animated.parallel([
      Animated.spring(stamp, { toValue: 1, friction: 5, tension: 220, useNativeDriver: true }),
      Animated.spring(bounce, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
    // Only a pick lands a stamp; a tile already on stays still when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  const name = copy.kitchens.names[kitchen];
  const dishes = copy.kitchens.dishes[kitchen];
  const stampScale = stamp.interpolate({ inputRange: [0, 1], outputRange: [size.kitchenStampStart, 1] });
  const stampFade = stamp.interpolate({ inputRange: [0, 0.35, 1], outputRange: [opacity.none, opacity.full, opacity.full] });
  return (
    <Animated.View style={[styles.tileWrap, { transform: [{ scale: bounce }] }]}>
      <Pressable
        testID={`kitchen-${kitchen}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        aria-checked={on}
        accessibilityLabel={copy.kitchens.tileLabel(name, dishes)}
        onPress={() => {
          playHaptic(on ? 'select' : 'stepDone');
          onPress();
        }}
        style={[styles.tile, on && styles.tileOn]}
      >
        <View style={styles.tileText}>
          <AppText weight="bold" tone={on ? 'default' : 'muted'}>
            {name}
          </AppText>
          <AppText variant="small" tone="secondary">
            {dishes}
          </AppText>
        </View>
        {on ? (
          <Animated.View
            style={[styles.stampWrap, { opacity: stampFade, transform: [{ scale: stampScale }, { rotate: `-${size.kitchenStampTiltDeg}deg` }] }]}
          >
            <LinearGradient colors={gradient.flame} style={styles.stamp}>
              <Icon name="checkmark" tint={color.onPrimary} small />
            </LinearGradient>
          </Animated.View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

/** The passport count, which pops each time a stamp lands or comes off. */
function Passport({ count }: { count: number }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduceMotion) return;
    pop.setValue(size.kitchenCountPop);
    const anim = Animated.spring(pop, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [count, pop, reduceMotion]);
  return (
    <Animated.View style={[styles.passport, count > 0 && styles.passportOn, { transform: [{ scale: pop }] }]} testID="kitchen-passport">
      <Icon name={count > 0 ? 'airplane' : 'airplane-outline'} tint={count > 0 ? color.accent : color.textMuted} small />
      <AppText variant="small" weight="semibold" tone={count > 0 ? 'accent' : 'muted'}>
        {count > 0 ? copy.kitchens.passport(count) : copy.kitchens.passportEmpty}
      </AppText>
    </Animated.View>
  );
}

export function KitchensField({ kitchens, onChange }: { kitchens: readonly Kitchen[]; onChange: (kitchens: Kitchen[]) => void }) {
  return (
    <View style={styles.group}>
      <Passport count={kitchens.length} />
      <View style={styles.grid}>
        {KITCHENS.map((k) => {
          const on = kitchens.includes(k);
          return (
            <KitchenTile
              key={k}
              kitchen={k}
              on={on}
              onPress={() => onChange(on ? kitchens.filter((x) => x !== k) : KITCHENS.filter((x) => x === k || kitchens.includes(x)))}
            />
          );
        })}
      </View>
      {kitchens.length > 0 ? (
        <View style={styles.menu} testID="kitchens-summary">
          <Icon name="sparkles" tint={color.accent} small />
          <AppText variant="small" weight="semibold" tone="accent" style={styles.flex}>
            {copy.kitchens.firstUp(kitchenList(kitchens))}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.sm },
  flex: { flex: 1 },
  passport: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  passportOn: { borderColor: color.accent, backgroundColor: color.accentSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tileWrap: { flexBasis: '40%', flexGrow: 1 },
  // Fills its row, so two neighbors always end on the same line.
  tile: {
    flexGrow: 1,
    minHeight: size.kitchenTileMin,
    borderRadius: radius.box,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.sm,
  },
  tileOn: { borderColor: color.borderGold, backgroundColor: color.chosen },
  tileText: { gap: spacing.xs, paddingRight: spacing.lg },
  stampWrap: { position: 'absolute', top: spacing.xs, right: spacing.xs },
  stamp: { width: size.kitchenStamp, height: size.kitchenStamp, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  menu: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.md, backgroundColor: color.accentSoft, padding: spacing.sm },
}));
