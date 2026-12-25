// A coin for each flip of a craving. On the card's page a tap turns the card to
// it, and the one that's showing has a ring. The ones they've made are gold with
// a check. After making one, its coin is stamped: it lands with a burst and a tap
// in the hand.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { TickBurst } from '@/components/TickBurst.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

export interface FlipCoin {
  /** The flip's own number in its craving. */
  option: number;
  name: string;
  /** In the collection, or null when there is no collection to be in. */
  made: boolean | null;
}

function Face({ coin, number }: { coin: FlipCoin; number: number }) {
  return coin.made ? (
    <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.coin, styles.gold]}>
      <Icon name="checkmark" tint={color.onPrimary} />
    </LinearGradient>
  ) : (
    <View style={[styles.coin, styles.blank]}>
      <AppText weight="semibold" tone="secondary">
        {String(number)}
      </AppText>
    </View>
  );
}

/** The coin of the flip just made: blank, then struck. */
function Stamped({ coin, number }: { coin: FlipCoin; number: number }) {
  const reduceMotion = useReduceMotion();
  const [fall] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [struck, setStruck] = useState(reduceMotion);
  useEffect(() => {
    if (reduceMotion) return;
    const drop = Animated.timing(fall, { toValue: 1, duration: duration.normal, delay: duration.flipStamp, easing: Easing.in(Easing.quad), useNativeDriver: true });
    drop.start();
    const lands = setTimeout(() => {
      setStruck(true);
      playHaptic('stepDone');
    }, duration.flipStamp + duration.normal);
    return () => {
      clearTimeout(lands);
      drop.stop();
    };
  }, [fall, reduceMotion]);
  return (
    <View>
      <Face coin={{ ...coin, made: false }} number={number} />
      <Animated.View
        style={[
          styles.over,
          {
            opacity: fall.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ scale: fall.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }, { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) }],
          },
        ]}
      >
        <Face coin={{ ...coin, made: true }} number={number} />
      </Animated.View>
      {struck ? <TickBurst /> : null}
    </View>
  );
}

export function FlipCoins({ coins, showing = null, stamped = null, onPick }: { coins: readonly FlipCoin[]; showing?: number | null; stamped?: number | null; onPick?: (option: number) => void }) {
  return (
    <View style={styles.row}>
      {coins.map((coin, i) => {
        const at = coin.option === showing;
        const label = coin.made === null ? coin.name : `${coin.name}. ${coin.made ? copy.swap.madePill : copy.swap.newPill}`;
        const face = coin.option === stamped ? <Stamped coin={coin} number={i + 1} /> : <Face coin={coin} number={i + 1} />;
        return onPick ? (
          <Pressable
            key={coin.option}
            testID={`swap-card-${coin.option}`}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: at }}
            aria-selected={at}
            onPress={() => onPick(coin.option)}
            style={({ pressed }) => [styles.ring, at ? styles.at : null, pressed ? styles.pressed : null]}
          >
            {face}
          </Pressable>
        ) : (
          <View key={coin.option} style={styles.ring} testID={`flip-coin-${coin.option}`} accessible accessibilityLabel={label}>
            {face}
          </View>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  ring: { width: size.coinRing, height: size.coinRing, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  at: { borderWidth: size.borderWidth, borderColor: color.gold },
  pressed: { transform: [{ scale: size.pressScale }] },
  coin: { width: size.coin, height: size.coin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  gold: { borderWidth: size.hairline, borderColor: color.borderGold },
  blank: { borderWidth: size.borderWidth, borderColor: color.borderGold, backgroundColor: color.surface },
  over: { position: 'absolute', top: 0, left: 0 },
}));
