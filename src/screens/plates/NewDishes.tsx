// The AI makes new dishes for her stage. It hears a meal and foods to use, out of
// a fixed list, never why. The phone then leaves out anything she doesn't eat,
// can't face or shouldn't have while pregnant, and says what each dish brings.

import { useState } from 'react';
import { View } from 'react-native';

import type { AiLimitScope } from '@core/aiLimits.ts';
import type { MealIdea, MealKind } from '@core/aiSchemas.ts';
import { dayNumber } from '@core/days.ts';
import { riskyDish } from '@core/safeFoods.ts';
import { basesFor, goodBases, ideaBrings, ideaSuits, PLATES } from '@core/stageMeals.ts';
import type { ProteinKey, StyleKey } from '@core/taste.ts';

import { track } from '@/analytics/index.ts';
import { useSession } from '@/auth/session.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { DishRow } from '@/components/DishRow.tsx';
import { Icon } from '@/components/Icon.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { startChef } from '@/cook/chefSession.ts';
import { copy } from '@/copy/en-US.ts';
import type { FoodsToday } from '@/feelGood/useFoodsNow.ts';
import { requestMealIdeas } from '@/ideas/ideasApi.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { HerMealsNow } from '@/meal/mealsNow.ts';
import { bringsLine } from '@/meal/words.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { SignChip } from '@/screens/cycle/CycleParts.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';

type Made = { kind: 'idle' } | { kind: 'busy' } | { kind: 'ok'; ideas: MealIdea[]; meal: MealKind } | { kind: 'limit'; guest: boolean; scope: AiLimitScope } | { kind: 'fallback' };

const MOST_BASES = 3;
const SHOWN = 3;
const COLD_STYLES: StyleKey[] = ['salads', 'smoothies'];

export function NewDishes({ foods, hers }: { foods: FoodsToday; hers: HerMealsNow }) {
  const t = copy.plates;
  const session = useSession();
  const numbersOff = useNumbersOff();
  const { prefs, numbers, today, profile } = foods;
  const { stage, feeding, group } = hers;
  const [meal, setMeal] = useState<MealKind>(hers.today.next?.meal ?? 'dinner');
  const [picked, setPicked] = useState<ProteinKey[]>([]);
  const [made, setMade] = useState<Made>({ kind: 'idle' });
  const can = basesFor(prefs);
  // Something she has left out since doesn't count any more.
  const bases = picked.filter((b) => can.includes(b));

  async function make() {
    playHaptic('tick');
    setMade({ kind: 'busy' });
    // Cold food only: it's asked for kinds of dish that are cold anyway, never told why.
    const madeWith = { proteins: bases.length > 0 ? bases : [...goodBases(stage, feeding, can, dayNumber(today))], styles: prefs.notNow?.includes('hotFood') ? COLD_STYLES : [] };
    const result = await requestMealIdeas({ meal, ...numbers, madeWith });
    if (result.status === 'ok') {
      playHaptic('stepDone');
      track('meal_ideas_dealt', { meal, count: result.ideas.length });
      setMade({ kind: 'ok', ideas: result.ideas, meal });
    } else if (result.status === 'limit') {
      setMade({ kind: 'limit', guest: session.status === 'ready' && session.isGuest, scope: result.scope });
    } else {
      setMade({ kind: 'fallback' });
    }
  }

  function cook(idea: MealIdea, of: MealKind) {
    startChef({
      recipe: { name: idea.name, proteinG: idea.protein_g, calories: idea.calories, minutes: idea.minutes, ingredients: idea.ingredients, steps: idea.steps },
      onMade: () => {
        logMeal({ foodName: idea.name, portion: idea.portion, servings: 1, caloriesPerServing: idea.calories, proteinGPerServing: idea.protein_g, isEstimate: true, source: 'idea', ingredients: idea.ingredients });
        track('meal_idea_logged', { meal: of, from: 'cook_this' });
      },
    });
  }

  // Checked against her answers as they are now, not as they were when she asked.
  const fine = made.kind === 'ok' ? made.ideas.filter((idea) => !(prefs.expecting && riskyDish(idea)) && ideaSuits(idea, prefs, hers.today.her.mild)).slice(0, SHOWN) : [];
  return (
    <View style={styles.section}>
      <Card testID="plates-ai">
        <View style={styles.row}>
          <Icon name="sparkles" tint={color.accent} small />
          <SectionLabel>{t.aiTitle}</SectionLabel>
        </View>
        <AppText tone="secondary">{t.aiLine}</AppText>
        <AppText variant="small" weight="semibold">
          {t.aiMeal}
        </AppText>
        <View style={styles.chips}>
          {PLATES.map((m) => (
            <SignChip
              key={m}
              testID={`plates-ai-meal-${m}`}
              label={copy.ideas.meals[m]}
              on={meal === m}
              onPress={() => {
                playHaptic('select');
                setMeal(m);
              }}
            />
          ))}
        </View>
        {can.length > 0 ? (
          <>
            <AppText variant="small" weight="semibold">
              {t.aiBase}
            </AppText>
            <View style={styles.chips}>
              {can.map((b) => (
                <SignChip
                  key={b}
                  testID={`plates-ai-base-${b}`}
                  label={t.bases[b]}
                  on={bases.includes(b)}
                  onPress={() => {
                    playHaptic('select');
                    setPicked(bases.includes(b) ? bases.filter((x) => x !== b) : [...bases, b].slice(-MOST_BASES));
                  }}
                />
              ))}
            </View>
            <AppText variant="small" tone="secondary">
              {t.aiBaseHint}
            </AppText>
          </>
        ) : null}
        <SecondaryButton testID="plates-ai-make" label={made.kind === 'busy' ? t.aiMaking : t.aiMake} disabled={made.kind === 'busy'} onPress={() => void make()} />
        <AppText variant="small" tone="secondary" testID="plates-ai-private">
          {profile.pregnantOrBreastfeeding ? `${t.aiPrivate} ${copy.move.aiPlan}` : t.aiPrivate}
        </AppText>
      </Card>
      {made.kind === 'limit' ? (
        <>
          <AppText tone="secondary" testID="plates-ai-limit">
            {made.guest ? t.aiLimitGuest : t.aiLimit}
          </AppText>
          <PlusLimitLink scope={made.scope} from="ideas" />
        </>
      ) : null}
      {made.kind === 'fallback' || (made.kind === 'ok' && fine.length === 0) ? (
        <AppText tone="secondary" testID="plates-ai-fallback">
          {made.kind === 'ok' ? t.aiNone : t.aiFallback}
        </AppText>
      ) : null}
      {made.kind === 'ok' && fine.length > 0 ? (
        <View style={styles.section} testID="plates-ai-made">
          <View style={styles.row}>
            <Icon name="shield-checkmark-outline" tint={color.accent} small />
            <AppText variant="small" weight="semibold" style={styles.flex} accessibilityLiveRegion="polite" testID="plates-ai-checked">
              {group === 'expecting' && prefs.expecting ? t.aiChecked.expecting : t.aiChecked.other}
            </AppText>
          </View>
          {fine.map((idea, i) => (
            <DishRow
              key={idea.name}
              testID={`plates-ai-dish-${i}`}
              pressTestID={`plates-ai-cook-${i}`}
              name={idea.name}
              hook={bringsLine(ideaBrings(idea, stage, feeding)) ?? idea.hook}
              detail={numbersOff ? copy.feelGood.dishMinutes(idea.minutes) : copy.feelGood.dishLine(idea.protein_g, idea.minutes)}
              accessibilityLabel={copy.feelGood.cook(idea.name)}
              onPress={() => cook(idea, made.meal)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  section: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
}));
