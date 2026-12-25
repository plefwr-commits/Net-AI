// The whole menu, under its own headings and in its own order, drinks and all.
// Every dish can be logged, and the search finds one by either of its names.

import { Pressable, View } from 'react-native';

import { type MenuDish, menuSections, searchMenu } from '@core/menuScan.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

function DishRow({ dish, first, logged, showCalories, onOpen }: { dish: MenuDish; first: boolean; logged: boolean; showCalories: boolean; onOpen: () => void }) {
  const printed = dish.printed_calories;
  const numbers = [
    copy.menu.rowProtein(dish.protein_low, dish.protein_high),
    ...(showCalories ? [printed === undefined ? copy.menu.rowCalories(dish.cal_low, dish.cal_high) : copy.menu.rowCalories(printed, printed)] : []),
  ].join(', ');
  const note = [showCalories && printed !== undefined ? copy.menu.printedShort : copy.menu.estimate, ...(dish.confidence === 'low' ? [copy.menu.hardToRead] : [])].join('. ');
  return (
    <Pressable
      testID={`menu-dish-${dish.name}`}
      accessibilityRole="button"
      accessibilityLabel={[dish.name, dish.original_name, numbers, note, logged ? copy.menu.logged : null].filter(Boolean).join('. ')}
      onPress={() => {
        playHaptic('select');
        onOpen();
      }}
      style={({ pressed }) => [styles.row, first ? null : styles.ruled, pressed ? styles.pressed : null]}
    >
      <View style={styles.words}>
        <AppText weight="semibold">{dish.name}</AppText>
        {dish.original_name ? (
          <AppText variant="small" tone="secondary">
            {dish.original_name}
          </AppText>
        ) : null}
        <AppText variant="small">{numbers}</AppText>
        <AppText variant="caption" tone="muted">
          {note}
        </AppText>
        {logged ? (
          <AppText variant="caption" weight="semibold" tone="accent">
            {copy.menu.logged}
          </AppText>
        ) : null}
      </View>
      <Icon name={logged ? 'checkmark-circle' : 'add-circle-outline'} tint={color.accent} />
    </Pressable>
  );
}

export function MenuList({
  dishes,
  logged,
  showCalories,
  query,
  finding,
  onQuery,
  onFind,
  onOpen,
}: {
  dishes: readonly MenuDish[];
  logged: ReadonlySet<string>;
  showCalories: boolean;
  query: string;
  /** Looking for a dish: the screen is the list's alone, and its header has the title. */
  finding: boolean;
  onQuery: (query: string) => void;
  onFind: () => void;
  onOpen: (dish: MenuDish) => void;
}) {
  const sections = menuSections(searchMenu(dishes, query));
  return (
    <View style={styles.wrap} testID="menu-full">
      {finding ? null : (
        <AppText variant="title" weight="bold" accessibilityRole="header">
          {copy.menu.fullTitle}
        </AppText>
      )}
      <TextField round testID="menu-find" value={query} onChangeText={onQuery} onFocus={onFind} placeholder={copy.menu.find} accessibilityLabel={copy.menu.find} returnKeyType="search" autoCorrect={false} maxLength={60} />
      {sections.length === 0 ? (
        <AppText tone="secondary" testID="menu-none">
          {copy.menu.none}
        </AppText>
      ) : null}
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          {section.title !== '' || sections.length > 1 ? (
            <AppText variant="small" weight="semibold" tone="secondary" accessibilityRole="header">
              {section.title || copy.menu.noHeading}
            </AppText>
          ) : null}
          <View style={styles.box}>
            {section.dishes.map((dish, i) => (
              <DishRow key={`${dish.page}-${i}-${dish.name}`} dish={dish} first={i === 0} logged={logged.has(dish.name)} showCalories={showCalories} onOpen={() => onOpen(dish)} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
  section: { gap: spacing.sm },
  box: { borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.border, backgroundColor: color.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.rowMin, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  ruled: { borderTopWidth: size.hairline, borderTopColor: color.border },
  pressed: { backgroundColor: color.surfaceRaised },
  words: { flex: 1, gap: spacing.xxs },
}));
