import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, gutter, size, spacing } from '@/theme/tokens.ts';

import { Ambient, type AmbientTone } from './Ambient.tsx';

export interface ScreenProps {
  children: ReactNode;
  /** Pinned under the scrolling content (where the one primary button lives). */
  footer?: ReactNode;
  scroll?: boolean;
  center?: boolean;
  /** The color of the glow behind the top of the screen. */
  glow?: AmbientTone;
  /** Pull down to refresh (Home). */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Shown in a tab: the tab bar takes care of the bottom edge. */
  tab?: boolean;
}

export function Screen({ children, footer, scroll = true, center = false, glow = 'energy', onRefresh, refreshing = false, tab = false }: ScreenProps) {
  const body = (
    // Without its own scroll, the body fills what's above the footer and no more
    // (so a screen with an inner list, like Ask Coach, keeps its footer on screen).
    <View style={[styles.content, scroll ? null : styles.flex, center ? styles.center : null]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.root} edges={tab ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
      <Ambient tone={glow} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            style={styles.flex}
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
    paddingBottom: spacing.xl,
    gap: spacing.xl,
  },
  center: { justifyContent: 'center' },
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
