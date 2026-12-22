import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import { KeyboardAvoidingView, type NativeScrollEvent, type NativeSyntheticEvent, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, gutter, size, spacing } from '@/theme/tokens.ts';

import { Marble } from './Material.tsx';
import { SoftEdges, useBeyond } from './SoftEdge.tsx';

export interface ScreenProps {
  children: ReactNode;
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
}

export function Screen({ children, footer, scroll = true, center = false, onRefresh, refreshing = false, tab = false, header, onScroll, page }: ScreenProps) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const { beyond, watch } = useBeyond();
  useEffect(() => {
    if (page !== undefined) scroller.current?.scrollTo?.({ y: 0, animated: false });
  }, [page]);
  const body = (
    // Without its own scroll, the body fills what's above the footer and no more
    // (so a screen with an inner list, like Ask Coach, keeps its footer on screen).
    <View style={[styles.content, scroll ? null : styles.flex, center ? styles.center : null]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.root} edges={tab ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
      <Marble />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {header ? <View style={styles.header}>{header}</View> : null}
        {scroll ? (
          // The tab bar has an edge of its own.
          <SoftEdges beyond={beyond} bottom={footer !== undefined || !tab}>
            <ScrollView
              {...watch}
              ref={scroller}
              testID="screen-scroll"
              style={styles.flex}
              onScroll={(event) => {
                watch.onScroll(event);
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

const styles = StyleSheet.create({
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
});
