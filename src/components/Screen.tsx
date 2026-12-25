import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, type NativeScrollEvent, type NativeSyntheticEvent, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { reduceMotionNow } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gutter, size, spacing, wornLook } from '@/theme/tokens.ts';

import { BringBackProvider } from './bringBack.ts';
import { Marble } from './Material.tsx';
import { CornerFlower } from './PageFlowers.tsx';
import { SeenPage, SeenProvider } from './seen.ts';
import { SoftEdges, useBeyond } from './SoftEdge.tsx';
import { BesideFlowerProvider, PageNameProvider, TopBar } from './TopBar.tsx';

export interface ScreenProps {
  children: ReactNode;
  /** The way out, at the top left. A chevron, for a screen (or a step) you went into. */
  back?: () => void;
  /** The same as a cross, for a screen that came up from below. */
  close?: () => void;
  leaveID?: string;
  /** What the bar calls the page once it has scrolled, when a card carries the title instead of a ScreenHeader. */
  pageName?: string;
  /** Beside the way out, instead of the page's name: a step bar, the coach. */
  bar?: ReactNode;
  /** Pinned under the scrolling content (where the one primary button lives). */
  footer?: ReactNode;
  scroll?: boolean;
  center?: boolean;
  /** Pull down to refresh (Home). */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Shown in a tab: the tab bar takes care of the bottom edge. */
  tab?: boolean;
  /** Pinned above the scrolling content (Stage 42's reading bar). */
  header?: ReactNode;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** For a screen that changes its content in place (setup's questions): each new page starts at the top. */
  page?: string;
  /** False when the top right corner is taken, or the page has flowers of its own (Home). */
  flower?: boolean;
}

export function Screen({ children, back, close, leaveID, pageName, bar, footer, scroll = true, center = false, onRefresh, refreshing = false, tab = false, header, onScroll, page, flower = true }: ScreenProps) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const { beyond, watch } = useBeyond();
  const [name, setName] = useState<string | null>(null);
  const [past, setPast] = useState(false);
  const [scrolled] = useState(() => new Animated.Value(0));
  const at = useRef(0);
  const [inView] = useState(() => new SeenPage());
  const bringBack = (y: number) => {
    const to = Math.max(0, y - spacing.sm);
    if (at.current > to) scroller.current?.scrollTo?.({ y: to, animated: !reduceMotionNow() });
  };
  const leave = back ?? close;
  const blooming = flower && !bar && !header && wornLook() === 'blush';
  useEffect(() => {
    if (page !== undefined) scroller.current?.scrollTo?.({ y: 0, animated: false });
    if (page !== undefined) scrolled.setValue(0);
  }, [page, scrolled]);
  const body = (
    // Without its own scroll, the body fills what's above the footer and no more
    // (so a screen with an inner list, like Ask Coach, keeps its footer on screen).
    <View style={[styles.content, leave ? styles.underBar : null, scroll ? null : styles.flex, center ? styles.center : null]}>
      <PageNameProvider value={setName}>
        <BesideFlowerProvider value={blooming && !leave}>
          <BringBackProvider value={bringBack}>
            <SeenProvider value={scroll ? inView.watchFor : null}>{children}</SeenProvider>
          </BringBackProvider>
        </BesideFlowerProvider>
      </PageNameProvider>
    </View>
  );
  return (
    <SafeAreaView style={styles.root} edges={tab ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
      <Marble />
      {blooming ? <CornerFlower scrolled={scrolled} besideTitle={!leave} /> : null}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {leave ? (
          <TopBar leave={{ kind: back ? 'back' : 'close', onPress: leave, testID: leaveID }} name={name ?? pageName ?? null} showName={past}>
            {bar}
          </TopBar>
        ) : null}
        {header ? <View style={styles.header}>{header}</View> : null}
        {scroll ? (
          // The tab bar has an edge of its own.
          <SoftEdges beyond={beyond} bottom={footer !== undefined || !tab}>
            <ScrollView
              {...watch}
              ref={scroller}
              testID="screen-scroll"
              style={styles.flex}
              onLayout={(event) => {
                watch.onLayout(event);
                inView.look({ height: event.nativeEvent.layout.height });
              }}
              onScroll={(event) => {
                watch.onScroll(event);
                inView.look({ top: event.nativeEvent.contentOffset.y });
                at.current = event.nativeEvent.contentOffset.y;
                setPast(event.nativeEvent.contentOffset.y > size.barNameAfter);
                scrolled.setValue(event.nativeEvent.contentOffset.y);
                onScroll?.(event);
              }}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              refreshControl={
                onRefresh ? (
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.accent} colors={[color.accent]} progressBackgroundColor={color.surface} />
                ) : undefined
              }
            >
              {body}
            </ScrollView>
          </SoftEdges>
        ) : (
          body
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = sheet(() => ({
  root: { flex: 1, backgroundColor: color.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: size.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: gutter,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  // The top bar already keeps the page off the status bar.
  underBar: { paddingTop: spacing.sm },
  center: { justifyContent: 'center' },
  header: { width: '100%', maxWidth: size.contentMaxWidth, alignSelf: 'center', paddingHorizontal: gutter, paddingTop: spacing.xs },
  footer: {
    width: '100%',
    maxWidth: size.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: gutter,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
}));
