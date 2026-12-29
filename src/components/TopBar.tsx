// The way out of a screen, at the top left where a thumb and an eye look for it:
// a chevron back to where you came from, or a cross for a screen that came up
// from below. Beside it, the screen's own thing if it has one (a step bar, the
// coach), or its name once the title has scrolled away.

import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { Animated, BackHandler, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gutter, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export interface Leave {
  kind: 'back' | 'close';
  onPress: () => void;
  testID?: string;
}

const NameContext = createContext<((name: string | null) => void) | null>(null);
export const PageNameProvider = NameContext.Provider;

/** True on a tab, where the page's title sits right beside the corner flower (PageFlowers.tsx). */
const BesideFlower = createContext(false);
export const BesideFlowerProvider = BesideFlower.Provider;
export const useBesideFlower = () => useContext(BesideFlower);

/** A screen's title tells the bar what to call the page once it has scrolled out of sight. */
export function usePageName(name: string): void {
  const tell = useContext(NameContext);
  useEffect(() => {
    if (!tell) return;
    tell(name);
    return () => tell(null);
  }, [tell, name]);
}

/** Android's own back button and gesture do what the bar's button does, one step at a time. */
function AndroidBack({ onPress }: { onPress: () => void }) {
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onPress();
        return true;
      });
      return () => sub.remove();
    }, [onPress]),
  );
  return null;
}

/** Room above the bar when the top of the page has none of its own, as in a browser. */
export const barRoom = (topInset: number): number => Math.max(spacing.xs, size.topRoom - topInset);

export function TopBar({ leave, name, showName, children }: { leave: Leave; name: string | null; showName: boolean; children?: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const { top } = useSafeAreaInsets();
  const [fade] = useState(() => new Animated.Value(0));
  const shown = showName && name !== null;
  useEffect(() => {
    const anim = Animated.timing(fade, { toValue: shown ? 1 : 0, duration: reduceMotion ? 0 : duration.barName, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [shown, fade, reduceMotion]);
  return (
    <View style={[styles.bar, { paddingTop: barRoom(top) }]}>
      <Pressable
        testID={leave.testID ?? 'screen-leave'}
        accessibilityRole="button"
        accessibilityLabel={leave.kind === 'back' ? copy.nav.back : copy.nav.close}
        hitSlop={size.hitSlop}
        onPress={leave.onPress}
        style={({ pressed }) => [styles.button, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Ionicons name={leave.kind === 'back' ? 'chevron-back' : 'close'} size={size.iconRow} color={color.text} />
      </Pressable>
      {Platform.OS === 'android' ? <AndroidBack onPress={leave.onPress} /> : null}
      {children ? (
        <View style={styles.beside}>{children}</View>
      ) : (
        <>
          {/* A second copy of the title, so screen readers skip it. */}
          <Animated.View pointerEvents="none" style={[styles.name, { opacity: fade }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {shown ? (
              <AppText weight="semibold" align="center" numberOfLines={1} testID="bar-name">
                {name}
              </AppText>
            ) : null}
          </Animated.View>
          <View style={styles.balance} />
        </>
      )}
    </View>
  );
}

const styles = sheet(() => ({
  bar: {
    width: '100%',
    maxWidth: size.contentMaxWidth,
    alignSelf: 'center',
    minHeight: size.topBar,
    paddingHorizontal: gutter,
    paddingBottom: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  button: {
    width: size.barButton,
    height: size.barButton,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beside: { flex: 1 },
  name: { flex: 1 },
  // As wide as the button, so the name sits in the middle of the screen.
  balance: { width: size.barButton },
}));
