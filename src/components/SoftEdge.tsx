// Where a scrolling page meets something that stays still (the status bar, the
// buttons at the bottom), it melts into the marble instead of being cut off in
// a hard line. An edge with nothing beyond it stays bare, so a page at rest is
// one clean slab.

import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useRef, useState } from 'react';
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, View } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { duration, gradient, spacing } from '@/theme/tokens.ts';

/** Which ends of a scrolling page have more beyond them. */
export interface Beyond {
  above: boolean;
  below: boolean;
}

/** Closer than this to an end counts as being there. */
const NEAR = spacing.xxs;

/** What's beyond each end of a scrolling list, and the props its ScrollView or FlatList reports with. */
export function useBeyond() {
  const at = useRef({ y: 0, shown: 0, whole: 0 });
  const [beyond, setBeyond] = useState<Beyond>({ above: false, below: false });
  const look = (change: Partial<{ y: number; shown: number; whole: number }>) => {
    const { y, shown, whole } = (at.current = { ...at.current, ...change });
    const above = y > NEAR;
    const below = shown > 0 && whole - shown - y > NEAR;
    // The same answer keeps the same object, so scrolling redraws nothing.
    setBeyond((was) => (was.above === above && was.below === below ? was : { above, below }));
  };
  const watch = {
    onScroll: ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => look({ y: e.contentOffset.y, shown: e.layoutMeasurement.height, whole: e.contentSize.height }),
    onLayout: (e: LayoutChangeEvent) => look({ shown: e.nativeEvent.layout.height }),
    onContentSizeChange: (_width: number, whole: number) => look({ whole }),
    scrollEventThrottle: duration.scrollThrottle,
  };
  return { beyond, watch };
}

export function SoftEdges({ beyond, top = true, bottom = true, children }: { beyond: Beyond; top?: boolean; bottom?: boolean; children: ReactNode }) {
  return (
    <View style={styles.fill}>
      {children}
      {top && beyond.above ? <LinearGradient testID="soft-edge-top" pointerEvents="none" colors={gradient.pageEdge} style={[styles.edge, styles.top]} /> : null}
      {bottom && beyond.below ? (
        <LinearGradient testID="soft-edge-bottom" pointerEvents="none" colors={gradient.pageFoot} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={[styles.edge, styles.bottom]} />
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  fill: { flex: 1 },
  edge: { position: 'absolute', left: 0, right: 0 },
  // No taller than the space above a page's first line, so nothing at rest is veiled.
  top: { top: 0, height: spacing.lg },
  bottom: { bottom: 0, height: spacing.xl },
}));
