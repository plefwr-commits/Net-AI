// What dinner takes: everything for the whole table, ticked when it's at home,
// with the rest one tap from the shopping list. And what helps while cooking.

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { hasAtHome, type DinnerRecord, type Thing, type Tip } from '@core/dinner.ts';
import type { LocalDate } from '@core/types.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { FoldRow } from '@/components/LinkRow.tsx';
import { removeShopping, useShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { listTonight, setHave } from '@/dinner/dinner.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.dinner;

/** The row says how much there is to buy, and opens the whole list. */
export function ShoppingFold({ dish, things, record, today, own }: { dish: PlannedDish; things: readonly Thing[]; record: DinnerRecord; today: LocalDate; /** Her own recipe, as she wrote it. */ own: boolean }) {
  const items = useShoppingList();
  const listed = new Set(items.filter((i) => i.dish === dish.recipe.name).map((i) => i.text));
  const missing = things.filter((thing) => !hasAtHome(record, today, thing.key));
  const toAdd = missing.filter((thing) => !listed.has(thing.line));
  return (
    <FoldRow testID="dinner-open-list" icon="cart-outline" title={t.listTitle} line={missing.length > 0 && toAdd.length === 0 ? t.listReady : t.toGet(missing.length)} lineTestID="dinner-list-line">
      <View style={styles.open}>
        <AppText variant="small" tone="secondary">
          {own ? t.asWritten : t.needLine}
        </AppText>
        <Card testID="dinner-need" style={styles.list}>
          {things.map((thing, i) => {
            const have = hasAtHome(record, today, thing.key);
            return (
              <Pressable
                key={`${i}-${thing.key}`}
                testID={`dinner-have-${i}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: have }}
                aria-checked={have}
                onPress={() => {
                  playHaptic('tick');
                  void setHave(today, thing.key, !have);
                  // It's in the kitchen after all, so it isn't one to buy.
                  const toBuy = have ? undefined : items.find((x) => x.dish === dish.recipe.name && x.text === thing.line && !x.checked);
                  if (toBuy) void removeShopping(toBuy.id);
                }}
                style={({ pressed }) => [styles.row, i > 0 ? styles.line : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <View style={[styles.check, have ? styles.checkOn : null]}>{have ? <Icon name="checkmark" tint={color.accent} small /> : null}</View>
                <AppText style={styles.flex} tone={have ? 'muted' : 'default'}>
                  {thing.line}
                </AppText>
              </Pressable>
            );
          })}
        </Card>
        {toAdd.length > 0 ? (
          <SecondaryButton
            testID="dinner-list"
            label={t.addRest(toAdd.length)}
            leading={<Icon name="cart-outline" tint={color.accent} />}
            onPress={() => {
              playHaptic('stepDone');
              void listTonight(dish);
            }}
          />
        ) : missing.length > 0 ? (
          <SecondaryButton testID="dinner-see-list" label={t.openList} onPress={() => router.push('/shopping')} />
        ) : null}
      </View>
    </FoldRow>
  );
}

const TIP_ICON: Record<Tip, IconName> = {
  rice: 'time-outline',
  quinoa: 'time-outline',
  twoSheets: 'grid-outline',
  twoRounds: 'layers-outline',
  microwave: 'time-outline',
  poultry: 'thermometer-outline',
  beef: 'thermometer-outline',
  fish: 'thermometer-outline',
  keep: 'snow-outline',
};

export function TipCard({ tips }: { tips: readonly Tip[] }) {
  return (
    <Card testID="dinner-tips" style={styles.points}>
      {tips.map((tip) => (
        <Point key={tip} icon={TIP_ICON[tip]} text={t.tips[tip]} />
      ))}
    </Card>
  );
}

/** A line with its small icon. */
export function Point({ icon, text, testID }: { icon: IconName; text: string; testID?: string }) {
  return (
    <View style={styles.point} testID={testID}>
      <View style={styles.pointIcon}>
        <Icon name={icon} tint={color.accent} small />
      </View>
      <AppText style={styles.flex}>{text}</AppText>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  open: { gap: spacing.md, paddingBottom: spacing.sm },
  list: { gap: spacing.none, paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin, paddingVertical: spacing.sm },
  line: { borderTopWidth: size.hairline, borderTopColor: color.border },
  check: { width: size.chefCheck, height: size.chefCheck, borderRadius: radius.pill, borderWidth: size.borderWidth, borderColor: color.borderStrong, alignItems: 'center', justifyContent: 'center' },
  checkOn: { borderColor: color.borderGold, backgroundColor: color.chosen },
  points: { gap: spacing.md },
  point: { flexDirection: 'row', gap: spacing.sm },
  pointIcon: { paddingTop: spacing.xxs },
}));
