// The three dishes picked for today, as cards that turn over one at a time. On
// each, the protein counts up first, then the calories. The best one can be
// logged from its own button; tapping either of the others opens it. A dish that
// goes over today's max says so in the same quiet words as everything else.

import { Pressable, View } from 'react-native';

import type { MenuDish, MenuPick } from '@core/menuScan.ts';

import { DAY_BLOOMS } from '@/art/flowers.ts';
import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { FoodTile } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { TurnCard } from '@/components/TurnCard.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

/** The flowers on their backs, one each. */
const BACKS = [DAY_BLOOMS.sunflower, DAY_BLOOMS.daisy, DAY_BLOOMS.dahlia] as const;

export const dishKey = (dish: MenuDish) => `${dish.page}-${dish.section}-${dish.name}`;

/** Why it's one of the three. Without the day's numbers, just what it adds. */
export function reasonFor(pick: MenuPick, quiet: boolean): string {
  return pick.reason === 'covers' && !quiet ? copy.menu.covers(pick.proteinG) : copy.menu.adds(pick.proteinG);
}

/** Low and high counted up together. */
const rolling = (low: number, high: number, say: (low: number, high: number) => string) => (n: number) => say(high > 0 ? Math.round((low * n) / high) : 0, n);

function Numbers({ dish, counts, showCalories, best }: { dish: MenuDish; counts: boolean; showCalories: boolean; best: boolean }) {
  const printed = dish.printed_calories;
  const [low, high] = printed === undefined ? [dish.cal_low, dish.cal_high] : [printed, printed];
  const variant = best ? 'title' : 'bodyLarge';
  return (
    <View style={styles.numbers}>
      <View style={styles.number}>
        <RollingNumber
          value={dish.protein_high}
          from={counts ? 0 : undefined}
          format={rolling(dish.protein_low, dish.protein_high, copy.menu.proteinRange)}
          variant={variant}
          weight="bold"
          tone="protein"
          numberOfLines={1}
          adjustsFontSizeToFit
          testID="menu-protein"
        />
        <AppText variant="small" weight="semibold" tone="secondary">
          {copy.menu.protein}
        </AppText>
        <AppText variant="caption" tone="muted">
          {copy.menu.estimate}
        </AppText>
      </View>
      {showCalories ? (
        <>
          <View style={styles.rule} />
          <View style={styles.number}>
            <RollingNumber
              value={high}
              from={counts ? 0 : undefined}
              format={rolling(low, high, copy.menu.caloriesRange)}
              delayMs={counts ? duration.countUp : 0}
              variant={variant}
              weight="semibold"
              numberOfLines={1}
              adjustsFontSizeToFit
              testID="menu-calories"
            />
            <AppText variant="small" weight="semibold" tone="secondary">
              {copy.menu.calories}
            </AppText>
            <AppText variant="caption" tone="muted">
              {printed === undefined ? copy.menu.estimate : copy.menu.fromMenu}
            </AppText>
          </View>
        </>
      ) : null}
    </View>
  );
}

/** Everything on the card, for a screen reader. */
function spoken(pick: MenuPick, reason: string, showCalories: boolean): string {
  const { dish } = pick;
  const calories = dish.printed_calories ?? null;
  return [
    dish.name,
    dish.original_name,
    reason,
    showCalories ? `${calories === null ? copy.menu.rowCalories(dish.cal_low, dish.cal_high) : copy.menu.rowCalories(calories, calories)}, ${calories === null ? copy.menu.estimate : copy.menu.fromMenu}` : null,
    showCalories && pick.over ? copy.menu.over : null,
  ]
    .filter(Boolean)
    .join('. ');
}

function Face({ pick, best, counts, showCalories, quiet, onOpen }: { pick: MenuPick; best: boolean; counts: boolean; showCalories: boolean; quiet: boolean; onOpen: () => void }) {
  const { dish } = pick;
  const reason = reasonFor(pick, quiet);
  const inside = (
    <>
      {best ? (
        <View style={styles.best} testID="menu-best">
          <Icon name="star" tint={color.gold} small />
          <AppText variant="caption" weight="semibold" tone="gold">
            {copy.menu.best}
          </AppText>
        </View>
      ) : null}
      <View style={styles.top}>
        <FoodTile name={foodArtFor(dish.name)} big={best} />
        <View style={styles.words}>
          <AppText variant={best ? 'title' : 'bodyLarge'} weight="semibold">
            {dish.name}
          </AppText>
          {dish.original_name ? (
            <AppText variant="small" tone="secondary">
              {dish.original_name}
            </AppText>
          ) : null}
          <AppText variant="small" weight="semibold" tone="accent">
            {reason}
          </AppText>
          {showCalories && pick.over ? (
            <AppText variant="small" tone="secondary" testID="menu-over">
              {copy.menu.over}
            </AppText>
          ) : null}
        </View>
        {best ? null : <Icon name="chevron-forward" tint={color.textMuted} small />}
      </View>
      <Numbers dish={dish} counts={counts} showCalories={showCalories} best={best} />
    </>
  );
  if (best) {
    return (
      <View style={[styles.card, styles.lifted]}>
        {inside}
        <PrimaryButton testID="menu-log-this" label={copy.menu.logThis} onPress={onOpen} />
      </View>
    );
  }
  return (
    <Pressable
      testID={`menu-open-${dishKey(dish)}`}
      accessibilityRole="button"
      accessibilityLabel={spoken(pick, reason, showCalories)}
      onPress={() => {
        playHaptic('select');
        onOpen();
      }}
      style={({ pressed }) => [styles.card, pressed ? styles.lifted : null]}
    >
      {inside}
    </Pressable>
  );
}

export function MenuPicks({
  picks,
  arriving,
  showCalories,
  quiet,
  onOpen,
}: {
  picks: readonly MenuPick[];
  /** They were picked just now, so they turn over. */
  arriving: boolean;
  showCalories: boolean;
  /** Numbers off: nothing about how much the day still needs. */
  quiet: boolean;
  onOpen: (dish: MenuDish) => void;
}) {
  return (
    <View style={styles.list} testID="menu-picks">
      {picks.map((pick, i) => (
        <View key={dishKey(pick.dish)} testID={`menu-pick-${i}`}>
          <TurnCard
            testID={`menu-pick-${i}-back`}
            seen={!arriving}
            turnsAfter={duration.clueWait + i * duration.menuNext}
            title={copy.menu.picksTitle}
            line={copy.menu.turnOver}
            art={BACKS[i % BACKS.length]}
            onTurn={() => {}}
          >
            {(turned) => <Face pick={pick} best={i === 0} counts={turned} showCalories={showCalories} quiet={quiet} onOpen={() => onOpen(pick.dish)} />}
          </TurnCard>
        </View>
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  list: { gap: spacing.md },
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.border, backgroundColor: color.surface },
  lifted: { backgroundColor: color.surfaceRaised, borderColor: color.borderGold },
  best: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: spacing.xxs },
  numbers: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.lg },
  number: { flex: 1 },
  rule: { width: size.hairline, backgroundColor: color.border },
}));
