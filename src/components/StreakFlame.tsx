// The streak flame. Lit (mint) while the streak is alive, cream at 50% when it
// isn't. "Freeze used" shows the day after a freeze, with no guilt.

import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { color, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

const FLAME =
  'M12 2.5c1.6 3.3 5.2 5.4 5.2 10a5.2 5.2 0 0 1-10.4 0c0-2.3 1.1-3.8 2.3-5.1.4 1.5 1.2 2.5 2.3 2.7-.1-2.8-.4-5.2.6-7.6z';

export interface StreakFlameProps {
  count: number;
  lit: boolean;
  /** One short line under the count ("Freeze used", restart copy). */
  note?: string | null;
  label: string;
  testID?: string;
}

export function StreakFlame({ count, lit, note, label, testID }: StreakFlameProps) {
  return (
    <View style={styles.row} testID={testID} accessible accessibilityLabel={note ? `${label}. ${note}` : label}>
      <Svg width={size.flame} height={size.flame} viewBox="0 0 24 24">
        <Path d={FLAME} fill={lit ? color.flameLit : color.flameUnlit} />
      </Svg>
      <View style={styles.text}>
        <AppText variant="title" weight="bold" tone={lit ? 'default' : 'muted'}>
          {String(count)}
        </AppText>
        {note ? (
          <AppText variant="caption" tone="muted">
            {note}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { gap: spacing.xxs },
});
