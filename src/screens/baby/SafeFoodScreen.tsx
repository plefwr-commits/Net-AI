// Better help 3: "Is it safe to eat?" Look up a food or a drink and get a plain
// answer for pregnancy or breastfeeding: yes, no, only steaming hot, a little,
// or ask first, with what to do and what to have instead. It works offline, it's
// free, and what's looked up is never sent or counted anywhere. A food that
// isn't here is said to be missing, never guessed at. The rules are
// @core/safeFoods.ts, from US food safety advice.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ASKED_MOST, type EatingFor, EATING_FOR, findSafeFoods, SAFE_FOODS, SAFE_GROUPS, type SafeFood, safeFood, type SafeFoodKey, type SafeGroup, type Verdict } from '@core/safeFoods.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { useBaby } from '@/baby/baby.ts';
import { AppText, type TextTone } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FoodTile } from '@/components/FoodArt.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { goBack } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** Each answer has a shape and a word of its own, so color is never the only thing that tells them apart. */
const LOOK: Record<Verdict, { icon: IconName; tone: TextTone; tint: string; fill: string }> = colorMap(() => ({
  yes: { icon: 'checkmark-circle', tone: 'accent', tint: color.accent, fill: color.valueGoodSoft },
  care: { icon: 'checkmark-circle-outline', tone: 'accent', tint: color.accent, fill: color.valueGoodSoft },
  hot: { icon: 'flame', tone: 'energy', tint: color.energy, fill: color.valueGreatSoft },
  little: { icon: 'contrast', tone: 'gold', tint: color.gold, fill: color.valueGreatSoft },
  ask: { icon: 'chatbubble-ellipses', tone: 'default', tint: color.text, fill: color.track },
  no: { icon: 'close-circle', tone: 'default', tint: color.text, fill: color.track },
}));

const GROUP_ART: Record<SafeGroup, FoodArtName> = { fish: 'fish', meat: 'steak', dairy: 'cheese', plants: 'apple', drinks: 'coffee', more: 'cookie' };

const ART: Record<SafeFoodKey, FoodArtName> = {
  rawFish: 'sushi', cookedSushi: 'sushi', salmon: 'fish', whiteFish: 'fish', lightTuna: 'fish', whiteTuna: 'fish', onceAWeekFish: 'fish', mercuryFish: 'fish', shrimp: 'skewer', rawShellfish: 'fish', smokedFish: 'fish',
  deliMeat: 'sub', hotDog: 'sub', salami: 'pizza', beef: 'burger', rareMeat: 'steak', chicken: 'drumstick', pork: 'steak', liver: 'steak', pate: 'toast', deliSalad: 'salad',
  cheese: 'cheese', milk: 'yogurt', rawMilk: 'shake', hardCheese: 'cheese', softCheese: 'cheese', brie: 'cheese', quesoFresco: 'cheese', eggs: 'egg', runnyEggs: 'egg', rawEggFoods: 'salad',
  produce: 'carrot', melon: 'pineapple', papaya: 'apple', sprouts: 'salad', nuts: 'peanut', beans: 'pod', grains: 'rice', spices: 'curry', seaweed: 'sushi',
  coffee: 'coffee', tea: 'coffee', soda: 'drink', energyDrink: 'drink', decaf: 'drink', ice: 'drink', sportsDrink: 'drink', gingerTea: 'coffee', herbalTea: 'coffee', juice: 'drink', kombucha: 'drink', alcohol: 'drink', alcoholFree: 'drink',
  leftovers: 'takeout', pizza: 'pizza', hotDishes: 'soup', spicy: 'curry', iceCream: 'icecream', chocolate: 'chocolate', sweets: 'cake', tamarindCandy: 'chocolate', rawDough: 'cookie', honey: 'pancakes', sweeteners: 'coffee', sauces: 'fries', proteinPowder: 'shake', supplements: 'plate', medicine: 'plate', cannabis: 'plate', notFood: 'plate',
};

function VerdictChip({ verdict }: { verdict: Verdict }) {
  const look = LOOK[verdict];
  return (
    <View style={[styles.verdict, { backgroundColor: look.fill }]}>
      <Icon name={look.icon} tint={look.tint} small />
      <AppText variant="caption" weight="semibold" tone={look.tone}>
        {copy.safeFood.verdicts[verdict]}
      </AppText>
    </View>
  );
}

/** A food with its answer. A tap opens what to do about it. */
function FoodRow({ food, who, open, onPress }: { food: SafeFood; who: EatingFor; open: boolean; onPress: () => void }) {
  const t = copy.safeFood;
  const words = t.foods[food.key];
  const verdict = food[who];
  return (
    <View style={[styles.food, open ? styles.foodOpen : null]} testID={`safe-food-${food.key}`}>
      <Pressable
        testID={`safe-open-${food.key}`}
        accessibilityRole="button"
        accessibilityLabel={`${words.name}. ${t.verdicts[verdict]}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => {
          playHaptic('select');
          onPress();
        }}
        style={({ pressed }) => [styles.foodHead, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <FoodTile name={ART[food.key]} />
        <View style={styles.foodWords}>
          <AppText weight="semibold">{words.name}</AppText>
          <VerdictChip verdict={verdict} />
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} tint={color.textMuted} small />
      </Pressable>
      {open ? (
        <FadeIn style={styles.answer}>
          <AppText testID={`safe-answer-${food.key}`}>{words[who]}</AppText>
          {who === 'pregnant' && food.had ? (
            <View style={styles.had} testID={`safe-had-${food.key}`}>
              <AppText variant="small" weight="semibold">
                {t.hadTitle}
              </AppText>
              <AppText variant="small" tone="secondary">
                {t.had[food.had]}
              </AppText>
            </View>
          ) : null}
        </FadeIn>
      ) : null}
    </View>
  );
}

/** Not in the list: said plainly, with the rules that hold for any food. */
function Unknown({ who }: { who: EatingFor }) {
  const t = copy.safeFood;
  return (
    <Card testID="safe-unknown">
      <AppText variant="bodyLarge" weight="semibold">
        {t.unknownTitle}
      </AppText>
      <AppText tone="secondary">{who === 'pregnant' ? t.unknownLine : t.unknownLineFeeding}</AppText>
      {who === 'pregnant'
        ? t.rules.map((rule) => (
            <View key={rule} style={styles.rule}>
              <Icon name="checkmark" tint={color.accent} small />
              <AppText style={styles.flex}>{rule}</AppText>
            </View>
          ))
        : null}
    </Card>
  );
}

export function SafeFoodScreen() {
  const t = copy.safeFood;
  const { plan } = useBaby();
  const [picked, setPicked] = useState<EatingFor | null>(null);
  const [typed, setTyped] = useState('');
  /** Null until a tap, so an answer we're sure of can open by itself; 'none' once it has been closed. */
  const [open, setOpen] = useState<SafeFoodKey | 'none' | null>(null);
  const [group, setGroup] = useState<SafeGroup | null>(null);
  const who: EatingFor = picked ?? (plan?.kind === 'born' ? 'feeding' : 'pregnant');
  const query = typed.trim();
  const found = query.length >= 2 ? findSafeFoods(query, who) : null;

  const row = (food: SafeFood, first = false) => {
    // The answer to what was typed is open already.
    const isOpen = open === food.key || (first && open === null);
    return <FoodRow key={food.key} food={food} who={who} open={isOpen} onPress={() => setOpen(isOpen ? 'none' : food.key)} />;
  };

  return (
    <Screen back={goBack} leaveID="safe-back">
      <ScreenHeader title={t.title} line={t.line} testID="safe-title" />
      <Segmented testID="safe-who" options={EATING_FOR.map((w) => ({ value: w, label: t.who[w] }))} value={who} onChange={setPicked} />
      <View style={styles.search}>
        <TextField
          testID="safe-search"
          value={typed}
          onChangeText={(text) => {
            setTyped(text);
            setOpen(null);
          }}
          placeholder={t.search}
          accessibilityLabel={t.searchLabel}
          autoCorrect={false}
          returnKeyType="search"
          maxLength={60}
        />
        {typed ? (
          <TextLink
            inline
            testID="safe-clear"
            label={t.clear}
            onPress={() => {
              setTyped('');
              setOpen(null);
            }}
          />
        ) : null}
      </View>

      {found ? (
        found.foods.length > 0 ? (
          <Section title={t.found[found.how]} testID="safe-results">
            <View style={styles.list}>{found.foods.map((food, i) => row(food, i === 0 && found.how === 'sure'))}</View>
          </Section>
        ) : (
          <Unknown who={who} />
        )
      ) : (
        <>
          <Section title={t.askedMost} testID="safe-most">
            <View style={styles.list}>{ASKED_MOST.map((key) => row(safeFood(key)))}</View>
          </Section>
          <Section title={t.browse}>
            <View style={styles.groups} testID="safe-groups">
              {SAFE_GROUPS.map((g) => (
                <Pressable
                  key={g}
                  testID={`safe-group-${g}`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: group === g }}
                  aria-expanded={group === g}
                  accessibilityLabel={t.groups[g]}
                  onPress={() => {
                    playHaptic('select');
                    setGroup(group === g ? null : g);
                    setOpen(null);
                  }}
                  style={({ pressed }) => [styles.group, group === g ? styles.groupOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
                >
                  <FoodTile name={GROUP_ART[g]} />
                  <AppText variant="small" weight="semibold" style={styles.flex}>
                    {t.groups[g]}
                  </AppText>
                </Pressable>
              ))}
            </View>
            {group ? (
              <FadeIn key={group}>
                <View style={styles.list} testID="safe-group-foods">
                  {SAFE_FOODS.filter((f) => f.group === group).map((food) => row(food))}
                </View>
              </FadeIn>
            ) : null}
          </Section>
        </>
      )}
      <AppText variant="small" tone="secondary" testID="safe-sources">
        {t.sources}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  search: { gap: spacing.xs },
  list: { gap: spacing.sm },
  food: { borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.border, backgroundColor: color.surface },
  foodOpen: { borderColor: color.borderGold },
  foodHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  foodWords: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xxs, paddingHorizontal: spacing.sm, borderRadius: radius.pill },
  answer: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  had: { gap: spacing.xxs, paddingTop: spacing.md, borderTopWidth: size.hairline, borderTopColor: color.border },
  rule: { flexDirection: 'row', gap: spacing.sm },
  groups: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  group: {
    flexGrow: 1,
    flexBasis: '40%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  groupOn: { borderColor: color.borderGold, backgroundColor: color.chosen },
}));
