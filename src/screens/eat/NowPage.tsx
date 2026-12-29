// "What should I eat?", for right now: one dish that suits how today feels, the
// meals left out and what's already been had, with "Something else" for another.
// A dish planned for this meal comes first. Under it, the usuals to log again in
// a tap, and the ways to look around: every recipe, five new ideas, the cookbook.

import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';

import type { MealKind } from '@core/aiSchemas.ts';
import { fitsSpeed, type Speed } from '@core/dinner.ts';
import { eatMoment, nextOf } from '@core/eat.ts';
import { findUsuals, type Usual } from '@core/usuals.ts';
import { dishOn, type PlannedDish, slotForMeal } from '@core/weekPlan.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { FoldRow, LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { cookRecipe } from '@/cook/cookRecipe.ts';
import { cookPlanned } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { builtIn } from '@/eat/builtIn.ts';
import { dishesNow, speedsAmong } from '@/eat/dishesNow.ts';
import type { FoodsToday } from '@/feelGood/useFoodsNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { plateReason } from '@/meal/words.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { Chips } from '@/screens/dinner/Chips.tsx';
import { DishCard, type DishFacts, Eyebrow } from '@/screens/dinner/DishCard.tsx';
import { CookCard } from '@/screens/home/CookCard.tsx';
import { UsualsRow } from '@/screens/log/UsualsRow.tsx';
import { MealsRow } from '@/screens/plates/MealsRow.tsx';
import { color } from '@/theme/tokens.ts';

const t = copy.eat;
/** The planned dish, among the keys of the recipes. */
const PLANNED = 'planned';
const USUALS = 6;
/** How many others go by under the lid. */
const TURNS = 4;

interface Answer {
  key: string;
  facts: DishFacts;
  planned: boolean;
  cook: () => void;
}

export function NowPage({
  foods,
  plan,
  had,
  tonight,
  head,
  back,
  shown,
  onShown,
  speed,
  onSpeed,
  firstLook,
}: {
  foods: FoodsToday;
  plan: readonly PlannedDish[];
  /** The meals had today. */
  had: ReadonlySet<MealKind>;
  /** Dinner has its own page to be decided on. */
  tonight: boolean;
  head: ReactNode;
  back: () => void;
  /** The dish she got to (null: the first). */
  shown: string | null;
  onShown: (key: string) => void;
  speed: Speed;
  onSpeed: (speed: Speed) => void;
  /** She has just come to the page, so the dish comes under its lid. */
  firstLook: boolean;
}) {
  const { prefs, today, minutes, meals, timeZone, nowMs, now, protein, showCalories } = foods;
  const numbersOff = useNumbersOff();
  // Ranked once, so the row never reshuffles under a finger.
  // One meal logged once isn't a usual yet, and it's no answer to "What should I eat?".
  const [usuals] = useState(() => findUsuals([...meals], nowMs, timeZone, Infinity).filter((u) => u.count > 1).slice(0, USUALS));
  const [turning, setTurning] = useState(false);
  const moment = eatMoment({ minutes, had, tonight });
  const eyebrow = <Eyebrow>{moment.bite === null ? copy.feelGood.meals[moment.meal] : t.bites[moment.bite]}</Eyebrow>;

  /** What it does for today's protein, when nothing about the day asks for more. */
  function lands(proteinG: number): string | null {
    if (numbersOff || protein.targetG <= 0 || protein.eatenG >= protein.targetG) return null;
    const after = Math.round(protein.eatenG + proteinG);
    if (after >= Math.round(protein.targetG)) return t.landsDone;
    // Its own grams are on the card already, so the first meal of the day doesn't say them again.
    return protein.eatenG > 0 ? t.lands(after) : t.start;
  }

  const dishes = dishesNow(foods, moment.meal);
  const speeds = speedsAmong(dishes);
  const kept = speeds.includes(speed) ? speed : 'any';
  const slot = slotForMeal(moment.meal);
  const planned = slot ? dishOn(plan, today, slot) : null;
  const ours = planned ? builtIn(planned.recipe.name) : null;
  const answers: Answer[] = [
    ...(planned && !planned.cooked && kept === 'any'
      ? [
          {
            key: PLANNED,
            planned: true,
            cook: () => cookPlanned(today, planned),
            facts: { eyebrow, name: ours?.name ?? planned.recipe.name, hook: ours?.hook ?? null, reason: lands(planned.recipe.proteinG), facts: factsOf(planned.recipe.proteinG, planned.recipe.minutes ?? null) },
          },
        ]
      : []),
    ...dishes
      .filter((d) => fitsSpeed(d.recipe, kept) && d.recipe.key !== ours?.key)
      .map(({ recipe, why, plate }) => ({
        key: recipe.key,
        planned: false,
        cook: () => cookRecipe(recipe),
        facts: { eyebrow, name: recipe.name, hook: recipe.hook, reason: (plate ? plateReason(plate.why) : why === 'good' ? null : copy.feelGood.why[why]) ?? lands(recipe.proteinG), facts: factsOf(recipe.proteinG, recipe.minutes) },
      })),
  ];
  function factsOf(proteinG: number, dishMinutes: number | null): string[] {
    if (dishMinutes === null) return numbersOff ? [] : [copy.weekPlan.protein(proteinG)];
    return [numbersOff ? copy.feelGood.dishMinutes(dishMinutes) : copy.feelGood.dishLine(proteinG, dishMinutes)];
  }
  const answer = answers.find((a) => a.key === shown) ?? answers[0] ?? null;
  const next = nextOf(answers.map((a) => a.key), answer?.key ?? null);
  // Back from another tab, the dish she had is simply there.
  const [known] = useState(firstLook ? null : (answer?.key ?? null));

  function logAgain(usual: Usual) {
    playHaptic('log');
    const meal = logMeal({
      foodName: usual.foodName,
      portion: usual.portion,
      servings: usual.servings,
      caloriesPerServing: usual.caloriesPerServing,
      proteinGPerServing: usual.proteinGPerServing,
      isEstimate: usual.isEstimate,
      source: 'recent',
      plants: usual.plants,
      fiberGPerServing: usual.fiberGPerServing,
    });
    if (meal) back();
  }

  return (
    <Screen
      back={back}
      leaveID="eat-back"
      footer={
        answer ? (
          <PrimaryButton testID="eat-cook" label={t.make} leading={<Icon name="flame" tint={color.onPrimary} />} onPress={answer.cook} />
        ) : (
          <PrimaryButton testID="eat-coach" label={copy.dinner.askCoach} onPress={() => router.push({ pathname: '/coach', params: { ask: now.needs[0] ?? 'good' } })} />
        )
      }
    >
      {head}
      {answer ? (
        <DishCard key={answer.key} id="eat" dish={answer.facts} lid={answer.key !== known} turning={turning ? answers.filter((a) => a.key !== answer.key).slice(0, TURNS).map((a) => a.facts.name) : []}>
          {answer.planned ? (
            <AppText variant="small" tone="secondary" testID="eat-planned">
              {copy.dinner.planned}
            </AppText>
          ) : null}
          {next !== null && next !== answer.key ? (
            <SecondaryButton
              testID="eat-other"
              label={copy.dinner.other}
              leading={<Icon name="shuffle" tint={color.accent} />}
              onPress={() => {
                playHaptic('cardFlip');
                setTurning(true);
                onShown(next);
              }}
            />
          ) : null}
        </DishCard>
      ) : (
        <AppText tone="secondary" testID="eat-none">
          {copy.feelGood.noDishes}
        </AppText>
      )}
      {speeds.length > 0 ? (
        <Chips
          testID="eat-speed"
          label={t.speedLabel}
          options={speeds.map((s) => ({ value: s, label: copy.dinner.speed[s] }))}
          picked={[kept]}
          onPick={(s) => {
            setTurning(false);
            onSpeed(s);
          }}
        />
      ) : null}

      <UsualsRow usuals={usuals} onLog={logAgain} showCalories={showCalories} />

      <LinkGroup testID="eat-more">
        {now.hers ? <MealsRow testID="eat-plates" hers={now.hers} /> : null}
        <FoldRow testID="eat-library" icon="restaurant-outline" title={copy.cook.title} line={t.libraryLine}>
          <CookCard
            inside
            mealNow={moment.meal}
            today={today}
            cookedLately={meals.filter((m) => m.source === 'idea').length}
            prefs={prefs}
            onOpen={cookRecipe}
            showCalories={showCalories && !numbersOff}
          />
        </FoldRow>
        <LinkRow testID="eat-ideas" icon="albums-outline" title={copy.ideas.title} line={t.ideasLine} onPress={() => router.push('/ideas')} />
        <LinkRow testID="eat-book" icon="book-outline" title={copy.cookbook.title} line={t.bookLine} onPress={() => router.push('/cookbook')} />
      </LinkGroup>
      <AppText variant="small" tone="secondary">
        {copy.feelGood.estimates}
      </AppText>
    </Screen>
  );
}
