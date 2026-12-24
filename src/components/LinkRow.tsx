// A row that opens something: an icon tile, a title, one line under it, and a
// chevron. Every way into another screen uses this row, so they all line up:
// the same height, the same padding, the same type. A FoldRow is the same row,
// and what it's about opens right under it.

import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';

import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText, type TextTone } from './AppText.tsx';
import { FadeIn } from './FadeIn.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { IconTile, type IconTileTone } from './IconTile.tsx';

export interface LinkRowProps {
  title: string;
  /** One line under the title. */
  line?: string;
  /** The line's color, when it says something new (a result that's ready, a price to claim). */
  lineTone?: TextTone;
  lineTestID?: string;
  icon?: IconName;
  iconTone?: IconTileTone;
  /** Drawn after the title (a small badge). */
  badge?: ReactNode;
  onPress: () => void;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Set on a row that opens in place: whether it's open. */
  open?: boolean;
}

export function LinkRow({ title, line, lineTone = 'secondary', lineTestID, icon, iconTone, badge, onPress, testID, accessibilityLabel, accessibilityHint, open }: LinkRowProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (line ? `${title}. ${line}` : title)}
      accessibilityHint={accessibilityHint}
      accessibilityState={open === undefined ? undefined : { expanded: open }}
      aria-expanded={open}
      onPress={() => {
        playHaptic('select');
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      {icon ? <IconTile name={icon} tone={iconTone} /> : null}
      <View style={styles.text}>
        <View style={styles.title}>
          <AppText weight="semibold" style={styles.flexText} numberOfLines={2}>
            {title}
          </AppText>
          {badge}
        </View>
        {line ? (
          <AppText variant="small" tone={lineTone} numberOfLines={2} testID={lineTestID}>
            {line}
          </AppText>
        ) : null}
      </View>
      <Icon name={open === undefined ? 'chevron-forward' : open ? 'chevron-up' : 'chevron-down'} tint={color.textMuted} small />
    </Pressable>
  );
}

/** A row that opens what it's about right under it, and closes it again. */
export function FoldRow({ children, ...row }: Omit<LinkRowProps, 'open' | 'onPress'> & { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.fold}>
      <LinkRow {...row} open={open} onPress={() => setOpen(!open)} />
      {open ? <FadeIn>{children}</FadeIn> : null}
    </View>
  );
}

/** Rows that belong together sit close, so a list reads as one list. */
export function LinkGroup({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View style={styles.group} testID={testID}>
      {children}
    </View>
  );
}

const styles = sheet(() => ({
  group: { gap: spacing.sm },
  fold: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + spacing.xxs,
    minHeight: size.rowMin,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  pressed: { backgroundColor: color.surfaceRaised, opacity: opacity.full },
  text: { flex: 1, gap: spacing.xxs },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flexText: { flexShrink: 1 },
}));
