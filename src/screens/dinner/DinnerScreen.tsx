// Dinner is handled. One tap picks tonight's dinner for everyone at the table,
// and "Something else" brings another. Then: how to plate it for a child, what
// to have in the kitchen (the rest goes on the shopping list), what helps while
// cooking, and a way to hand it all to whoever's cooking.
//
// Made on the phone from what it already has. Who's at the table and what they
// eat is never sent, and never counted.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share } from 'react-native';

import { clashWith, type DinnerRecord, dinnerNamed, fitsSpeed, NEW_TABLE, platesFor, prefsForTable, rankDinners, type Speed, speedsFor, type Table, tipsFor, tonightOf } from '@core/dinner.ts';
import { dishOn } from '@core/weekPlan.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { EmptyState } from '@/components/EmptyState.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { usePlan, usePlanLoaded } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { cookTonight, decideTonight, nightOff, saveTable, setSpeed, thingsOn, useDinner } from '@/dinner/dinner.ts';
import { dinnerText } from '@/dinner/dinnerText.ts';
import { dinnerAsk, useDinnerShows } from '@/dinner/useDinnerAsk.ts';
import { type FoodsToday, useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { goBack } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { Chips } from './Chips.tsx';
import { DishCard, type DishFacts, DishPicture } from './DishCard.tsx';
import { KidPlate, kidLines } from './KidPlate.tsx';
import { NeedSection, Point, TipCard } from './Kitchen.tsx';
import { TableForm } from './TableForm.tsx';

const t = copy.dinner;
const TURNS = 6;

/** Sharing as text: phones always; the web only where the browser can share. */
const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

const FILLERS: readonly FoodArtName[] = ['pasta', 'taco', 'soup'];

/** Three different drawings for the cards on the table: tonight's likely ones first. */
function threeOf(names: readonly string[]): [FoodArtName, FoodArtName, FoodArtName] {
  const [a, b, c] = [...new Set<FoodArtName>([...names.map(foodArtFor), ...FILLERS])];
  return [a, b, c];
}

export function DinnerScreen() {
  const foods = useFoodsNow();
  const { record, loaded } = useDinner();
  const shows = useDinnerShows(foods?.profile ?? null);
  if (!foods) return <Redirect href="/" />;
  if (foods.waiting || !loaded) return <HoldingScreen />;
  if (!shows) return <Redirect href="/home" />;
  return <Dinner foods={foods} record={record} />;
}

function WeekRow() {
  return <LinkRow testID="dinner-week" icon="calendar-outline" title={copy.weekPlan.planLink} line={t.weekLine} onPress={() => router.push('/week')} />;
}

/** Who it's for, and the way to change it. */
function TableRow({ table, onPress }: { table: Table; onPress: () => void }) {
  return (
    <Pressable testID="dinner-table" accessibilityRole="button" accessibilityLabel={`${t.forTable(table.grownups, table.kids)}. ${t.changeTable}`} onPress={onPress} style={({ pressed }) => [styles.table, { opacity: pressed ? opacity.pressed : opacity.full }]}>
      <Icon name="people-outline" tint={color.accent} small />
      <AppText weight="semibold" tone="accent">
        {t.forTable(table.grownups, table.kids)}
      </AppText>
      <Icon name="create-outline" tint={color.accent} small />
    </Pressable>
  );
}

function Dinner({ foods, record }: { foods: FoodsToday; record: DinnerRecord }) {
  const params = useLocalSearchParams<{ fresh?: string }>();
  const { today, prefs, now, change } = foods;
  const plan = usePlan(today);
  const planLoaded = usePlanLoaded();
  const [draft, setDraft] = useState<Table | null>(null);
  const [asked, setAsked] = useState<Speed>('any');
  // The dish there was before a pick (null: none). A new one turns up once; one that was already there is simply there.
  const [before, setBefore] = useState<string | null | undefined>(params.fresh === '1' ? null : undefined);
  const [none, setNone] = useState(false);
  if (!planLoaded) return <HoldingScreen />;

  const { table } = record;
  const tonight = tonightOf(record, today);
  const dish = dishOn(plan, today, 'dinner');
  const ask = dinnerAsk({ record, prefs, now, mild: change?.mildToday ?? false, plan, today });

  async function decide(speed: Speed, forTable: Table = ask.table) {
    playHaptic('milestone');
    setBefore(dish?.id ?? null);
    setNone((await decideTonight({ ...ask, table: forTable }, speed)) === null);
  }

  if (!table || draft) {
    const form = draft ?? table ?? NEW_TABLE;
    const first = !table;
    return (
      <Screen
        back={first ? goBack : () => setDraft(null)}
        leaveID="dinner-back"
        page={first ? 'first' : 'table'}
        footer={
          <PrimaryButton
            testID={first ? 'dinner-decide' : 'dinner-save-table'}
            label={first && !dish ? t.decide : t.saveTable}
            onPress={() => {
              void (async () => {
                await saveTable(today, form);
                setDraft(null);
                if (first && !dish) await decide('any', form);
              })();
            }}
          />
        }
      >
        <ScreenHeader title={first ? t.title : t.changeTable} line={first ? t.lineFirst : null} testID="dinner-title" />
        <TableForm table={form} prefs={prefs} onChange={setDraft} />
        <AppText variant="small" tone="secondary">
          {t.privateNote}
        </AppText>
      </Screen>
    );
  }

  const editTable = () => {
    playHaptic('select');
    setDraft(table);
  };
  const speeds = speedsFor(prefs, table);
  const speedChips = (speed: Speed, onPick: (speed: Speed) => void) =>
    speeds.length > 1 ? <Chips testID="dinner-speed" label={t.speedLabel} options={speeds.map((s) => ({ value: s, label: t.speed[s] }))} picked={[speed]} onPick={onPick} /> : null;

  // ---------- nothing picked yet, or nobody's cooking
  if (!dish) {
    const ideas = rankDinners({ ...ask, speed: asked });
    if (none || ideas.length === 0) {
      return (
        <Screen back={goBack} leaveID="dinner-back" footer={<PrimaryButton testID="dinner-coach" label={t.askCoach} onPress={() => router.push({ pathname: '/coach', params: { ask: 'dinner' } })} />}>
          <ScreenHeader title={t.noneTitle} line={t.noneLine} testID="dinner-title" />
          <TableRow table={table} onPress={editTable} />
          <LinkGroup>
            <WeekRow />
          </LinkGroup>
        </Screen>
      );
    }
    return (
      <Screen back={goBack} leaveID="dinner-back" footer={<PrimaryButton testID="dinner-decide" label={t.decide} onPress={() => void decide(asked)} />}>
        <ScreenHeader title={tonight.off ? t.offTitle : t.homeTitle} line={tonight.off ? t.offLine : t.homeLine} testID="dinner-title" />
        <TableRow table={table} onPress={editTable} />
        {tonight.off ? null : <EmptyState art={threeOf(ideas.map((p) => p.recipe.name))} />}
        {speedChips(asked, setAsked)}
        <LinkGroup>
          <WeekRow />
        </LinkGroup>
      </Screen>
    );
  }

  const recipe = dinnerNamed(dish.recipe.name);

  // ---------- cooked
  if (dish.cooked) {
    return (
      <Screen back={goBack} leaveID="dinner-back">
        <ScreenHeader title={t.doneTitle} line={t.doneLine(recipe?.name ?? dish.recipe.name)} testID="dinner-title" />
        <Card testID="dinner-done">
          <DishPicture name={recipe?.name ?? dish.recipe.name} />
          <Point icon="snow-outline" text={t.tips.keep} />
        </Card>
        <LinkGroup>
          <WeekRow />
        </LinkGroup>
      </Screen>
    );
  }

  // ---------- decided
  const plates = platesFor(table);
  const ranked = rankDinners({ ...ask, speed: 'any' });
  const why = recipe ? (ranked.find((p) => p.recipe.key === recipe.key)?.why ?? null) : null;
  const facts: DishFacts = {
    name: recipe?.name ?? dish.recipe.name,
    hook: recipe?.hook ?? null,
    reason: why && why !== 'good' ? copy.feelGood.why[why] : null,
    minutes: recipe?.minutes ?? dish.recipe.minutes ?? null,
    proteinG: recipe?.proteinG ?? dish.recipe.proteinG,
  };
  const turning = before !== undefined && before !== dish.id ? ranked.filter((p) => p.recipe.key !== recipe?.key).slice(0, TURNS).map((p) => p.recipe.name) : [];
  const clash = recipe ? clashWith(recipe, prefs, table) : null;
  const pickedHere = recipe !== null && tonight.seen.includes(recipe.key);
  const careful = table.avoid.length > 0 || prefsForTable(prefs, table).avoid.length > 0 || table.noMeat;
  const things = thingsOn(dish, record);
  const forWho = t.forTable(table.grownups, table.kids);

  function send() {
    if (!dish || !table) return;
    const kid = table.kids > 0 ? kidLines(recipe, table, prefs, today) : null;
    const message = dinnerText({
      title: t.shareTonight(facts.name),
      forWho,
      needTitle: t.shareNeed,
      lines: things.map((thing) => thing.line),
      stepsTitle: t.shareSteps,
      steps: recipe?.steps ?? dish.recipe.steps,
      kidTitle: kid ? t.shareKids(table.kids) : null,
      kid: kid ? [kid.plate, ...(kid.sure ? [kid.sure] : [])] : [],
    });
    void Share.share({ message }).catch(() => {});
  }

  return (
    <Screen
      back={goBack}
      leaveID="dinner-back"
      footer={<PrimaryButton testID="dinner-cook" label={t.cook} leading={<Icon name="flame" tint={color.onPrimary} />} onPress={() => cookTonight(today, dish)} />}
    >
      <ScreenHeader title={t.title} testID="dinner-title" />
      <TableRow table={table} onPress={editTable} />

      <DishCard key={dish.id} dish={facts} turning={turning}>
        {clash ? (
          <Point icon="alert-circle-outline" text={t.clash[clash]} testID="dinner-clash" />
        ) : !recipe && careful ? (
          <Point icon="alert-circle-outline" text={t.ownDish} testID="dinner-own" />
        ) : !pickedHere ? (
          <AppText variant="small" tone="secondary" testID="dinner-planned">
            {t.planned}
          </AppText>
        ) : null}
        <SecondaryButton testID="dinner-other" label={t.other} leading={<Icon name="shuffle" tint={color.accent} />} onPress={() => void decide(tonight.speed)} />
      </DishCard>
      {speedChips(tonight.speed, (speed) => void (recipe && fitsSpeed(recipe, speed) ? setSpeed(today, speed) : decide(speed)))}

      {table.kids > 0 ? <KidPlate recipe={recipe} table={table} prefs={prefs} today={today} /> : null}
      <NeedSection dish={dish} things={things} record={record} today={today} own={recipe === null} />
      <Section title={t.goodTitle}>
        <TipCard tips={recipe ? tipsFor(recipe, plates) : ['keep']} />
      </Section>

      <LinkGroup>
        {canShare ? <LinkRow testID="dinner-send" icon="paper-plane-outline" title={t.send} line={t.sendLine} onPress={send} /> : null}
        <WeekRow />
        <LinkRow
          testID="dinner-off"
          icon="moon-outline"
          title={t.off}
          onPress={() => void nightOff(today)}
        />
      </LinkGroup>
      <AppText variant="small" tone="secondary" testID="dinner-private">
        {t.privateNote}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  table: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.sm, minHeight: size.touchMin, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surface },
}));
