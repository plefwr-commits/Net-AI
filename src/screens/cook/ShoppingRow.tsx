// One thing on the shopping list. Ticked, its circle turns gold with a small burst
// and a line is drawn through its name; then it waits in its place until the
// ticking pauses (useLeaving.ts). With Reduce Motion it's simply ticked.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, useWindowDimensions, View } from 'react-native';

import type { ShoppingItem } from '@core/shopping.ts';

import { AppText } from '@/components/AppText.tsx';
import { Bounce } from '@/components/Bounce.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { TickBurst } from '@/components/TickBurst.tsx';
import { removeShopping } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, lineHeight, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** The circle's jump when it's ticked. */
const JUMP = 1.28;
/** Taller than this many lines, and the words are on more than one. */
const ONE_LINE = 1.5;

/** The line through a name, drawn from the left. */
function Strike() {
  const [draw] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const line = Animated.timing(draw, { toValue: 1, duration: duration.strike, easing: Easing.out(Easing.quad), useNativeDriver: true });
    line.start();
    return () => line.stop();
  }, [draw]);
  return <Animated.View testID="shopping-strike" pointerEvents="none" style={[styles.strike, { transform: [{ scaleX: draw }] }]} />;
}

export function ShoppingRow({ item, fresh, arriving, onTick }: { item: ShoppingItem; /** Ticked a moment ago, and still in its aisle. */ fresh: boolean; /** It comes in while the list is being used, so it pops in. */ arriving: boolean; onTick: (item: ShoppingItem) => void }) {
  const reduceMotion = useReduceMotion();
  const { fontScale } = useWindowDimensions();
  const [arrives] = useState(arriving);
  const [oneLine, setOneLine] = useState(false);
  const on = item.checked || fresh;
  // Food for her whole week isn't for one dish, and saying so on every row would only be noise.
  const dish = item.dish === copy.gentleWeek.listName ? null : item.dish;
  // A name on two lines is struck by the text itself: one drawn line would miss the second.
  const drawn = fresh && oneLine && !reduceMotion;
  const row = (
    <View style={[styles.row, on && styles.rowOn]}>
      <Pressable
        testID={`shopping-item-${item.id}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        aria-checked={on}
        accessibilityLabel={dish ? `${item.text}, ${copy.shopping.forDish(dish)}` : item.text}
        onPress={() => onTick(item)}
        style={({ pressed }) => [styles.rowMain, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <View>
          {fresh ? <TickBurst /> : null}
          <Bounce on={fresh} to={JUMP}>
            {on ? (
              <LinearGradient colors={gradient.protein} style={styles.check}>
                <Icon name="checkmark" tint={color.onPrimary} small />
              </LinearGradient>
            ) : (
              <View style={[styles.check, styles.checkOpen]} />
            )}
          </Bounce>
        </View>
        <View style={styles.flex}>
          <View style={styles.name} onLayout={(e) => setOneLine(e.nativeEvent.layout.height < lineHeight.body * fontScale * ONE_LINE)}>
            <AppText style={on && !drawn ? styles.struck : undefined} tone={on ? 'muted' : 'default'}>
              {item.text}
            </AppText>
            {drawn ? <Strike /> : null}
          </View>
          {dish ? (
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {copy.shopping.forDish(dish)}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        testID={`shopping-remove-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={copy.shopping.remove(item.text)}
        hitSlop={size.hitSlop}
        onPress={() => {
          playHaptic('tick');
          void removeShopping(item.id);
        }}
        style={({ pressed }) => [styles.remove, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="close" tint={color.textMuted} small />
      </Pressable>
    </View>
  );
  return arrives ? <PopIn>{row}</PopIn> : row;
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
  },
  rowOn: { borderColor: color.protein, backgroundColor: color.proteinSoft },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin, paddingVertical: spacing.sm },
  check: { width: size.chefCheck, height: size.chefCheck, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  checkOpen: { borderWidth: size.borderWidth, borderColor: color.protein },
  // As wide as its words, so the line drawn through them is too.
  name: { alignSelf: 'flex-start', justifyContent: 'center' },
  strike: { position: 'absolute', left: 0, right: 0, height: size.strike, borderRadius: radius.pill, backgroundColor: color.protein, transformOrigin: 'left' },
  struck: { textDecorationLine: 'line-through' },
  remove: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
}));
