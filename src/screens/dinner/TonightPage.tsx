// Dinner is handled: the Tonight page of "What should I eat?". One dinner for
// everyone at the table, picked as the page opens, and "Something else" brings
// another. Under it, each a tap away: how to plate it for a child, what to have
// in the kitchen (the rest goes on the shopping list), what helps while cooking,
// and a way to hand it all to whoever's cooking.
//
// Made on the phone from what it already has. Who's at the table and what they
// eat is never sent, and never counted.

import { router } from 'expo-router';
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform, Pressable, Share } from 'react-native';

import { clashWith, type DinnerRecord, dinnerNamed, fitsSpeed, NEW_TABLE, platesFor, prefsForTable, rankDinners, type Speed, speedsFor, type Table, tipsFor, tonightOf } from '@core/dinner.ts';
import { dishOn, type PlannedDish } from '@core/weekPlan.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { foodArtFor } from '@/art/foodArtFor.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { EmptyState } from '@/components/EmptyState.tsx';
import { Icon } from '@/components/Icon.tsx';
import { FoldRow, LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { cookTonight, decideTonight, nightOff, saveTable, setSpeed, thingsOn } from '@/dinner/dinner.ts';
import { dinnerText } from '@/dinner/dinnerText.ts';
import { dinnerAsk } from '@/dinner/useDinnerAsk.ts';
import type { FoodsToday } from '@/feelGood/useFoodsNow.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { Chips } from './Chips.tsx';
import { DishCard, type DishFacts, DishPicture, Eyebrow } from './DishCard.tsx';
import { KidPlate, kidLines } from './KidPlate.tsx';
import { Point, ShoppingFold, TipCard } from './Kitchen.tsx';
import { TableForm } from './TableForm.tsx';

const t = copy.dinner;
const TURNS = 4;

/** Sharing as text: phones always; the web only where the browser can share. */
const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

const FILLERS: readonly FoodArtName[] = ['pasta', 'taco', 'soup'];

/** Three different drawings for the cards on the table: tonight's likely ones first. */
function threeOf(names: readonly string[]): [FoodArtName, FoodArtName, FoodArtName] {
  const [a, b, c] = [...new Set<FoodArtName>([...names.map(foodArtFor), ...FILLERS])];
  return [a, b, c];
}

/** Who it's for, and the way to change it: over the dish's name, or on its own while there's no dish. */
function TableRow({ table, alone = false, onPress }: { table: Table; alone?: boolean; onPress: () => void }) {
  const words = t.forTable(table.grownups, table.kids);
  return (
    <Pressable testID="dinner-table" accessibilityRole="button" accessibilityLabel={`${words}. ${t.changeTable}`} hitSlop={size.hitSlop} onPress={onPress} style={({ pressed }) => [styles.table, alone ? styles.alone : null, { opacity: pressed ? opacity.pressed : opacity.full }]}>
      {alone ? <Icon name="people-outline" tint={color.accent} small /> : null}
      <Eyebrow>{words}</Eyebrow>
      <Icon name="create-outline" tint={color.accent} small />
    </Pressable>
  );
}

/** `fresh`: its dinner was picked a moment ago, on Today, so it turns up here. `firstLook`: she has just come to the page. `had`: dinner has been eaten already. */
export function TonightPage({ foods, record, plan, had, fresh, firstLook, head, back }: { foods: FoodsToday; record: DinnerRecord; plan: readonly PlannedDish[]; had: boolean; fresh: boolean; firstLook: boolean; head: ReactNode; back: () => void }) {
  useTried('dinner');
  const { today, prefs, now, change } = foods;
  const numbersOff = useNumbersOff();
  const { table } = record;
  const tonight = tonightOf(record, today);
  const dish = dishOn(plan, today, 'dinner');
  const ask = dinnerAsk({ record, prefs, now, mild: change?.mildToday ?? false, plan, today });
  // With the table known and nothing in the way, opening the page is asking.
  const [atOnce, setAtOnce] = useState(() => table !== null && !dish && !tonight.off && !had && rankDinners({ ...ask, speed: tonight.speed }).length > 0);
  const [draft, setDraft] = useState<Table | null>(null);
  const [asked, setAsked] = useState<Speed>('any');
  // The dish there was before a pick (null: none). A new one turns up once; one that was already there is simply there.
  const [before, setBefore] = useState<string | null | undefined>(fresh || atOnce ? null : undefined);
  const [none, setNone] = useState(false);

  async function decide(speed: Speed, forTable: Table = ask.table) {
    playHaptic('milestone');
    setBefore(dish?.id ?? null);
    setNone((await decideTonight({ ...ask, table: forTable }, speed)) === null);
  }

  const started = useRef(false);
  const decideAtOnce = useEffectEvent(async () => {
    if (!atOnce || started.current) return;
    started.current = true;
    await decideTonight(ask, tonight.speed);
    setAtOnce(false);
  });
  useEffect(() => {
    void decideAtOnce();
  }, []);

  // ---------- who's at the table: once, and again whenever she changes it
  if (!table || draft) {
    const form = draft ?? table ?? NEW_TABLE;
    const first = !table;
    return (
      <Screen
        back={first ? back : () => setDraft(null)}
        leaveID="dinner-back"
        page={first ? 'first' : 'table'}
        footer={
          <PrimaryButton
            testID={first ? 'dinner-decide' : 'dinner-save-table'}
            label={first && !dish ? t.decide : t.saveTable}
            onPress={() => {
              void (async () => {
                const deciding = first && !dish;
                // From the form straight to the dish, with nothing in between.
                setAtOnce(deciding);
                await saveTable(today, form);
                setDraft(null);
                if (deciding) await decide('any', form);
                setAtOnce(false);
              })();
            }}
          />
        }
      >
        {first ? (
          <>
            {head}
            <AppText tone="secondary" testID="dinner-first">
              {t.lineFirst}
            </AppText>
          </>
        ) : (
          <ScreenHeader title={t.changeTable} testID="dinner-title" />
        )}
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

  // ---------- a dinner is on its way, a night off, dinner had already, or nothing of ours fits
  if (!dish) {
    if (atOnce) {
      return (
        <Screen back={back} leaveID="dinner-back" page="ask">
          {head}
        </Screen>
      );
    }
    const ideas = rankDinners({ ...ask, speed: asked });
    if (none || ideas.length === 0) {
      return (
        <Screen back={back} leaveID="dinner-back" page="ask" footer={<PrimaryButton testID="dinner-coach" label={t.askCoach} onPress={() => router.push({ pathname: '/coach', params: { ask: 'dinner' } })} />}>
          {head}
          <Section title={t.noneTitle} line={t.noneLine} testID="dinner-none">
            <TableRow alone table={table} onPress={editTable} />
          </Section>
        </Screen>
      );
    }
    const title = tonight.off ? t.offTitle : had ? t.doneTitle : t.homeTitle;
    const line = tonight.off ? t.offLine : had ? t.hadLine : t.homeLine;
    return (
      <Screen back={back} leaveID="dinner-back" page="ask" footer={<PrimaryButton testID="dinner-decide" label={t.decide} onPress={() => void decide(asked)} />}>
        {head}
        <Section title={title} line={line} testID="dinner-ask">
          <TableRow alone table={table} onPress={editTable} />
        </Section>
        {tonight.off ? null : <EmptyState art={threeOf(ideas.map((p) => p.recipe.name))} />}
        {speedChips(asked, setAsked)}
      </Screen>
    );
  }

  const recipe = dinnerNamed(dish.recipe.name);
  const name = recipe?.name ?? dish.recipe.name;

  // ---------- cooked
  if (dish.cooked) {
    return (
      <Screen back={back} leaveID="dinner-back" page="done">
        {head}
        <Section title={t.doneTitle} line={t.doneLine(name)} testID="dinner-finished">
          <Card testID="dinner-done">
            <DishPicture name={name} />
            <Point icon="snow-outline" text={t.tips.keep} />
          </Card>
        </Section>
      </Screen>
    );
  }

  // ---------- decided
  const plates = platesFor(table);
  const ranked = rankDinners({ ...ask, speed: 'any' });
  const why = recipe ? (ranked.find((p) => p.recipe.key === recipe.key)?.why ?? null) : null;
  const minutes = recipe?.minutes ?? dish.recipe.minutes ?? null;
  const facts: DishFacts = {
    eyebrow: <TableRow table={table} onPress={editTable} />,
    name,
    hook: recipe?.hook ?? null,
    reason: why && why !== 'good' ? copy.feelGood.why[why] : null,
    facts: [...(minutes === null ? [] : [t.minutes(minutes)]), ...(numbersOff ? [] : [t.onYourPlate(recipe?.proteinG ?? dish.recipe.proteinG)])],
  };
  const turning = before !== undefined && before !== dish.id ? ranked.filter((p) => p.recipe.key !== recipe?.key).slice(0, TURNS).map((p) => p.recipe.name) : [];
  const clash = recipe ? clashWith(recipe, prefs, table) : null;
  const pickedHere = recipe !== null && tonight.seen.includes(recipe.key);
  const careful = table.avoid.length > 0 || prefsForTable(prefs, table).avoid.length > 0 || table.noMeat;
  const things = thingsOn(dish, record);

  function send() {
    if (!dish || !table) return;
    const kid = table.kids > 0 ? kidLines(recipe, table, prefs, today) : null;
    const message = dinnerText({
      title: t.shareTonight(name),
      forWho: t.forTable(table.grownups, table.kids),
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
      back={back}
      leaveID="dinner-back"
      page="dish"
      footer={<PrimaryButton testID="dinner-cook" label={t.cook} leading={<Icon name="flame" tint={color.onPrimary} />} onPress={() => cookTonight(today, dish)} />}
    >
      {head}
      <DishCard key={dish.id} id="dinner" dish={facts} lid={firstLook || turning.length > 0} turning={turning}>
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

      <LinkGroup testID="dinner-more">
        {table.kids > 0 ? (
          <FoldRow testID="dinner-open-kids" icon="happy-outline" title={t.kidPlate(table.kids)} line={t.kidLine(table.small)}>
            <KidPlate recipe={recipe} table={table} prefs={prefs} today={today} />
          </FoldRow>
        ) : null}
        <ShoppingFold dish={dish} things={things} record={record} today={today} own={recipe === null} />
        <FoldRow testID="dinner-open-tips" icon="bulb-outline" title={t.goodTitle} line={t.goodLine}>
          <TipCard tips={recipe ? tipsFor(recipe, plates) : ['keep']} />
        </FoldRow>
        {canShare ? <LinkRow testID="dinner-send" icon="paper-plane-outline" title={t.send} line={t.sendLine} onPress={send} /> : null}
        <LinkRow testID="dinner-off" icon="moon-outline" title={t.off} onPress={() => void nightOff(today)} />
      </LinkGroup>
      <AppText variant="small" tone="secondary" testID="dinner-private">
        {t.privateNote}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  table: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.sm },
  alone: { minHeight: size.touchMin, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surface },
}));
