// The two things Log food's camera reads, on the camera itself like the modes on
// a phone's own: the plate in front of you, or the menu.

import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export type Subject = 'meal' | 'menu';

export function CameraSwitch({ value, onChange }: { value: Subject; onChange: (value: Subject) => void }) {
  const LABEL: Record<Subject, string> = { meal: copy.menu.mealPhoto, menu: copy.menu.scan };
  return (
    <View style={styles.place} pointerEvents="box-none">
      <View style={styles.pill} accessibilityRole="radiogroup" accessibilityLabel={copy.menu.switchLabel} testID="log-what">
        {(['meal', 'menu'] as const).map((subject) => {
          const selected = subject === value;
          return (
            <Pressable
              key={subject}
              testID={`log-what-${subject}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              aria-checked={selected}
              onPress={() => {
                if (selected) return;
                playHaptic('select');
                onChange(subject);
              }}
              style={[styles.side, selected ? styles.selected : null]}
            >
              <AppText variant="small" weight="semibold" tone={selected ? 'default' : 'secondary'} align="center" numberOfLines={1}>
                {LABEL[subject]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  place: { position: 'absolute', top: spacing.md, left: spacing.md, right: spacing.md, alignItems: 'center' },
  pill: { flexDirection: 'row', padding: spacing.xxs, gap: spacing.xxs, borderRadius: radius.pill, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surface },
  side: { flexShrink: 1, minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill },
  selected: { backgroundColor: color.chosen },
}));
