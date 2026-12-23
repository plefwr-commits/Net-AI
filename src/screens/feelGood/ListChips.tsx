// Things to pick up, each one tap away from the shopping list. A tick once it's
// there. What the list says is only the thing's name, never why it's on it.

import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { addToShoppingList, useShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function ListChips({ names, testID }: { names: readonly string[]; testID: string }) {
  const shopping = useShoppingList();
  const listed = new Set(shopping.map((i) => i.text.toLowerCase()));
  return (
    <View style={styles.chips}>
      {names.map((name, i) => {
        const on = listed.has(name.toLowerCase());
        return (
          <Pressable
            key={name}
            testID={`${testID}-${i}`}
            accessibilityRole="button"
            accessibilityLabel={on ? `${name}. ${copy.garden.onList}` : `${copy.garden.addToList}: ${name}`}
            disabled={on}
            onPress={() => {
              playHaptic('select');
              void addToShoppingList([name], null, 'nutrients');
            }}
            style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name={on ? 'checkmark' : 'add'} tint={color.accent} small />
            <AppText variant="small" weight="semibold">
              {name}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  chipOn: { backgroundColor: color.chosen },
}));
