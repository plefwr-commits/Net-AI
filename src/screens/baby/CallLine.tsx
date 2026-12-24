// Better help 3: a headache or swelling can be nothing, or can be the reason to
// call today (CDC, Hear Her). Said right where she taps it, and again with her foods.

import { View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function CallLine() {
  return (
    <View style={styles.box} testID="baby-call">
      <Icon name="call-outline" tint={color.accent} small />
      <View style={styles.words}>
        <AppText variant="small" weight="semibold">
          {copy.baby.callTitle}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.baby.callLine}
        </AppText>
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  box: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.chosen },
  words: { flex: 1, gap: spacing.xxs },
}));
