// What a screen shows before it has anything to list: three plates' worth of
// drawn cards, fanned like a hand about to be dealt, over a line that says how
// the first thing gets here. It takes the space the list will take.

import { View } from 'react-native';

import type { FoodArtName } from '@/art/foodArt.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { FoodArt } from './FoodArt.tsx';

type Three = readonly [FoodArtName, FoodArtName, FoodArtName];

export function EmptyState({ art, title, line, testID }: { art: Three; title?: string; line?: string; /** On the line that says what to do. */ testID?: string }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.fan} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
        {art.map((name, i) => (
          <View key={name} style={[styles.card, i === 1 ? styles.front : null, { transform: [{ rotate: `${(i - 1) * size.ideaTiltDeg}deg` }] }]}>
            <FoodArt name={name} width={size.foodArtBig} />
          </View>
        ))}
      </View>
      {title || line ? (
        <View style={styles.words}>
          {title ? (
            <AppText variant="bodyLarge" weight="semibold" align="center">
              {title}
            </AppText>
          ) : null}
          {line ? (
            <AppText tone="secondary" align="center" testID={testID}>
              {line}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xl, paddingVertical: spacing.xl },
  fan: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' },
  card: {
    width: size.emptyCard,
    aspectRatio: size.emptyCardShape,
    marginHorizontal: -spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The middle card sits a little higher and over the other two.
  front: { zIndex: 1, marginBottom: spacing.md, backgroundColor: color.surface },
  words: { gap: spacing.xs, paddingHorizontal: spacing.lg },
}));
