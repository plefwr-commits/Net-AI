// How the shop is going: a gold bar with the cart riding along it. It stays above
// the button at the bottom, so it's in view wherever you are in the list. Each tick
// rolls the cart on with a little rattle. With Reduce Motion it's simply there.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { rockAngle, rocks } from '@/components/GiftBox.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

/** How far the cart tips as it rolls, in degrees. */
const RATTLE = 12;

export function CartBar({ inCart, toGet }: { inCart: number; toGet: number }) {
  const reduceMotion = useReduceMotion();
  const done = toGet === 0;
  const share = inCart / Math.max(1, inCart + toGet);
  const [along] = useState(() => new Animated.Value(share));
  const [rock] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const was = useRef(inCart);
  useEffect(() => {
    if (reduceMotion) {
      along.setValue(share);
      return;
    }
    const roll = Animated.timing(along, { toValue: share, duration: duration.cartRoll, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    roll.start();
    return () => roll.stop();
  }, [share, reduceMotion, along]);
  useEffect(() => {
    const more = inCart > was.current;
    was.current = inCart;
    if (!more || reduceMotion) return;
    const rattle = rocks(rock, duration.cartRock);
    rattle.start();
    return () => {
      rattle.stop();
      rock.setValue(0);
    };
  }, [inCart, reduceMotion, rock]);

  const reach = Math.max(0, width - size.cartDisc);
  return (
    <View style={styles.wrap}>
      <AppText variant="small" weight="semibold" tone={done ? 'gold' : 'protein'} testID="shopping-status">
        {copy.shopping.status(toGet, inCart)}
      </AppText>
      <View style={styles.road} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.track}>
          {/* The gold ends under the middle of the cart. */}
          <Animated.View style={[styles.fill, { transform: [{ translateX: along.interpolate({ inputRange: [0, 1], outputRange: [size.cartDisc / 2 - width, -size.cartDisc / 2] }) }] }]}>
            <LinearGradient colors={done ? gradient.flame : gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gold} />
          </Animated.View>
        </View>
        <Animated.View testID="shopping-cart-disc" style={[styles.disc, { transform: [{ translateX: along.interpolate({ inputRange: [0, 1], outputRange: [0, reach] }) }, { rotate: rockAngle(rock, RATTLE) }] }]}>
          <Icon name="cart" tint={color.gold} small />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.xxs },
  road: { height: size.cartDisc, justifyContent: 'center' },
  track: { height: size.cartTrack, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  fill: { flex: 1 },
  gold: { flex: 1 },
  disc: {
    position: 'absolute',
    left: 0,
    width: size.cartDisc,
    height: size.cartDisc,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
