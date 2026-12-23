// The top of a screen: a title, a line saying what it's for, and sometimes a
// small word over it saying which part of the app you're in. Every plain screen
// starts with this one, so titles sit at the same height, the same distance
// from the line under them, wherever you go.

import type { ReactNode } from 'react';
import { View } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { useBesideFlower, usePageName } from './TopBar.tsx';

export interface ScreenHeaderProps {
  title: string;
  line?: string | null;
  /** The small word over the title. */
  kicker?: string | null;
  align?: 'left' | 'center';
  /** At the end of the title's line: a counter, a share button. */
  side?: ReactNode;
  /** Under the line: a note, a badge. */
  children?: ReactNode;
  testID?: string;
  kickerTestID?: string;
}

export function ScreenHeader({ title, line, kicker, align = 'left', side, children, testID, kickerTestID }: ScreenHeaderProps) {
  usePageName(title);
  const clear = useBesideFlower() && align === 'left' ? styles.clear : null;
  const heading = (
    <AppText variant="headline" weight="bold" align={align} accessibilityRole="header" testID={testID} style={side ? styles.flex : null}>
      {title}
    </AppText>
  );
  return (
    <View style={styles.header}>
      {kicker ? (
        <AppText variant="small" weight="semibold" tone="accent" align={align} testID={kickerTestID}>
          {kicker}
        </AppText>
      ) : null}
      {side ? (
        <View style={styles.row}>
          {heading}
          {side}
        </View>
      ) : (
        heading
      )}
      {line ? (
        <AppText tone="secondary" align={align} style={clear}>
          {line}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

const styles = sheet(() => ({
  header: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  clear: { paddingRight: size.cornerFlowerClear },
}));
