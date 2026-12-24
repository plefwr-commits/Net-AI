// The child's plate: the same dinner, served in a way a picky kid can say yes
// to, with one food they know. The grown-up picks what's on it, the child picks
// how much. For ages 1 to 3, what to cut small. No amounts, no rewards.

import { View } from 'react-native';

import { cutsFor, type SureFood, sureThing, type Table } from '@core/dinner.ts';
import type { Recipe, RecipePrefs } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, size, spacing } from '@/theme/tokens.ts';

import { Point } from './Kitchen.tsx';

const t = copy.dinner;

/** How to plate it for a child, and the food they know that goes with it. */
export function kidLines(recipe: Recipe | null, table: Table, prefs: RecipePrefs, today: LocalDate): { plate: string; sure: string | null } {
  const plates: Partial<Record<string, string>> = t.plates;
  const sure: { food: SureFood; inDish: boolean } | null = sureThing(recipe, table, prefs, today);
  return { plate: (recipe && plates[recipe.key]) ?? t.plateAny, sure: sure ? (sure.inDish ? t.know : t.add)[sure.food] : null };
}

export function KidPlate({ recipe, table, prefs, today }: { recipe: Recipe | null; table: Table; prefs: RecipePrefs; today: LocalDate }) {
  const { plate, sure } = kidLines(recipe, table, prefs, today);
  return (
    <Section title={t.kidPlate(table.kids)}>
      <Card testID="dinner-kid" style={styles.card}>
        <Point icon="restaurant-outline" text={plate} testID="dinner-kid-plate" />
        {sure ? <Point icon="heart-outline" text={sure} testID="dinner-kid-sure" /> : null}
        {table.small ? (
          <View style={styles.small} testID="dinner-kid-small">
            <AppText variant="small" weight="semibold" tone="accent">
              {t.smallTitle}
            </AppText>
            <Point icon="cut-outline" text={t.smallAll} />
            {recipe ? cutsFor(recipe).map((cut) => <Point key={cut} icon="cut-outline" text={t.cuts[cut]} />) : null}
            <AppText variant="small" tone="secondary">
              {t.smallBaby}
            </AppText>
          </View>
        ) : null}
        <AppText variant="small" tone="secondary" testID="dinner-kid-rule">
          {t.kidRule}
        </AppText>
      </Card>
    </Section>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.md },
  small: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: size.hairline, borderTopColor: color.border },
}));
