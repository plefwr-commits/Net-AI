// Plan your week (Stage 22). Pick breakfast, lunch or dinner, then "Fill my
// week": a dish for every empty day, cookbook favorites first, then recipes in
// your diet with the proteins you love up front, never the same one twice.
// Each day: cook it (Chef mode, then it's logged and ticked off), swap it, or
// take it off; an empty day picks from a short list. "Shop for the week" puts
// every ingredient still to cook on the shopping list. All cooked: confetti.
// It's also the week in "What should I eat?", with that page's title and tabs on top.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, isoWeekday, toAppDay } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';
import { dishOn, PLAN_SLOTS, type PlannedDish, type PlanRecipe, type PlanSlot, planDates, swapDish, weekProgress } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { useCookbook } from '@/cook/cookbook.ts';
import { cookPlanned, fillMyWeek, planChoices, planDish, removeDish, shopForWeek, swapPlanned, usePlan } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { cookTonight, tableChoices, toBuy, useDinner } from '@/dinner/dinner.ts';
import { dinnerAsk, useDinnerShows } from '@/dinner/useDinnerAsk.ts';
import { carefulFood, useFeelGood } from '@/feelGood/feelGood.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useTaste } from '@/learn/taste.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useProfile } from '@/profile/profile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE_MS = 60_000;
const PICK_COUNT = 6;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function dayLabel(date: LocalDate, today: LocalDate): string {
  if (date === today) return copy.weekPlan.today;
  if (date === addDays(today, 1)) return copy.weekPlan.tomorrow;
  const [, month, day] = date.split('-').map(Number);
  return copy.weekPlan.day(copy.weekdays[isoWeekday(date) - 1], copy.months[month - 1], day);
}

/** `head`: the title and tabs of the page it's on, in place of its own. `onTonight`: that page's way to tonight's dinner. */
export function PlanScreen({ head, onTonight }: { head?: ReactNode; onTonight?: () => void } = {}) {
  const profile = useProfile();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const today = toAppDay(nowMs, timeZone).date;
  const plan = usePlan(today);
  const cookbook = useCookbook();
  const learning = useTaste();
  const { topics } = useFeelGood();
  const dinner = useDinner();
  const dinnerShows = useDinnerShows(profile);
  const [slot, setSlot] = useState<PlanSlot>('dinner');
  const [picking, setPicking] = useState<LocalDate | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (!profile) return <Redirect href="/" />;
  const prefs = { diet: profile.diet, avoid: profile.avoid, focus: profile.focus, practices: profile.practices, kitchens: profile.kitchens, expecting: carefulFood(profile, topics), likes: learning.on ? learning.taste.proteins.map((p) => p.key) : [] };
  // Dinner is handled: with a table set, dinners suit everyone at it and are sized for it.
  const table = dinnerShows ? dinner.record.table : null;
  const forTable = table !== null && slot === 'dinner';
  const everyone = planChoices(slot, prefs, cookbook);
  const choices = forTable ? tableChoices(everyone, dinnerAsk({ record: dinner.record, prefs, now: null, mild: false, plan, today })) : everyone;
  const askTonight = dinnerShows && dinner.loaded && slot === 'dinner' && !dishOn(plan, today, 'dinner');
  const all = [...choices.favorites, ...choices.recipes];
  const dates = planDates(today);
  const progress = weekProgress(plan, today, slot);
  const emptyDays = progress.days - progress.planned;
  const allCooked = progress.planned === progress.days && progress.cooked === progress.planned;

  async function fill() {
    playHaptic('stepDone');
    // For a table they're in order already, best first; without one, the recipes turn over by the day.
    const n = await fillMyWeek(today, slot, forTable ? { favorites: [...choices.favorites, ...choices.recipes], recipes: [] } : choices);
    if (n > 0) playSound('quest');
    setNote(copy.weekPlan.filled(n));
  }

  async function shop() {
    playHaptic('stepDone');
    const n = await shopForWeek(today, (dish) => (table ? toBuy(dish, dinner.record) : null));
    track('plan_shopped', { count: n });
    setNote(copy.weekPlan.shopped(n));
  }

  return (
    <Screen
      back={goBack}
      footer={
        <>
          {emptyDays > 0 ? (
            <PrimaryButton testID="plan-fill" label={copy.weekPlan.fill} onPress={() => void fill()} leading={<Icon name="sparkles" tint={color.onPrimary} />} />
          ) : (
            <PrimaryButton testID="plan-shop" label={copy.weekPlan.shop} onPress={() => void shop()} leading={<Icon name="cart" tint={color.onPrimary} />} />
          )}
        </>
      }
    >
      {head ? (
        <>
          {head}
          <AppText tone="secondary">{copy.weekPlan.subtitle}</AppText>
        </>
      ) : (
        <ScreenHeader title={copy.weekPlan.title} line={copy.weekPlan.subtitle} />
      )}

      <Segmented
        testID="plan-slot"
        options={PLAN_SLOTS.map((s) => ({ value: s, label: copy.weekPlan.slots[s] }))}
        value={slot}
        onChange={(s) => {
          setSlot(s);
          setPicking(null);
          setNote(null);
        }}
      />

      <View style={styles.progress}>
        <AppText weight="semibold" tone={allCooked ? 'gold' : 'protein'} testID="plan-status">
          {copy.weekPlan.status(progress.planned, progress.cooked, progress.days)}
        </AppText>
        <View style={styles.bar}>
          <View style={[styles.barPlanned, { width: `${Math.round((progress.planned / progress.days) * 100)}%` }]} />
          <LinearGradient
            colors={gradient.flame}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.barCooked, { width: `${Math.round((progress.cooked / progress.days) * 100)}%` }]}
          />
        </View>
        {note ? (
          <AppText variant="small" weight="semibold" tone="accent" testID="plan-note">
            {note}
          </AppText>
        ) : null}
        {emptyDays > 0 && progress.planned > 0 ? <TextLink inline testID="plan-shop-link" label={copy.weekPlan.shop} onPress={() => void shop()} /> : null}
      </View>

      {allCooked ? (
        <View style={styles.done} testID="plan-all-cooked">
          <Confetti />
          <Icon name="trophy" tint={color.gold} big />
          <AppText variant="title" weight="bold" tone="gold" align="center">
            {copy.weekPlan.allCooked}
          </AppText>
          <AppText tone="secondary" align="center">
            {copy.weekPlan.allCookedDetail}
          </AppText>
        </View>
      ) : progress.planned === 0 ? (
        <AppText tone="secondary" testID="plan-empty">
          {copy.weekPlan.empty}
        </AppText>
      ) : null}

      {askTonight ? (
        <LinkGroup>
          <LinkRow testID="plan-dinner" icon="restaurant-outline" title={copy.dinner.row} line={copy.dinner.rowLine} onPress={onTonight ?? (() => router.push({ pathname: '/eat', params: { when: 'tonight' } }))} />
        </LinkGroup>
      ) : null}
      {table && forTable ? (
        <AppText variant="small" tone="secondary" testID="plan-for-table">
          {copy.dinner.weekFor(table.grownups, table.kids)}
        </AppText>
      ) : null}

      <View style={styles.days}>
        {dates.map((date) => {
          const dish = dishOn(plan, date, slot);
          const label = dayLabel(date, today);
          return (
            <View key={date} style={styles.day} testID={`plan-day-${date}`}>
              <AppText variant="small" weight="semibold" tone={date === today ? 'protein' : 'muted'}>
                {label}
              </AppText>
              {dish ? (
                <DishRow dish={dish} today={today} candidates={all} canSwap={swapDish(plan, dish, all, today) !== null} forTable={table !== null} />
              ) : picking === date ? (
                <Picker
                  title={copy.weekPlan.pickTitle(label)}
                  favorites={choices.favorites.slice(0, PICK_COUNT)}
                  recipes={choices.recipes.slice(0, PICK_COUNT)}
                  onPick={(recipe) => {
                    playHaptic('stepDone');
                    setPicking(null);
                    void planDish(today, date, slot, recipe);
                  }}
                  onCancel={() => setPicking(null)}
                />
              ) : (
                <Pressable
                  testID={`plan-add-${date}`}
                  accessibilityRole="button"
                  onPress={() => {
                    playHaptic('tick');
                    setPicking(date);
                  }}
                  style={({ pressed }) => [styles.add, { opacity: pressed ? opacity.pressed : opacity.full }]}
                >
                  <Icon name="add" tint={color.accent} small />
                  <AppText weight="semibold" tone="accent">
                    {copy.weekPlan.add}
                  </AppText>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

function DishRow({ dish, today, candidates, canSwap, forTable }: { dish: PlannedDish; today: LocalDate; candidates: readonly PlanRecipe[]; canSwap: boolean; /** Cooks for everyone at the table. */ forTable: boolean }) {
  const r = dish.recipe;
  return (
    <View style={[styles.dish, dish.cooked && styles.dishCooked]} testID={`plan-dish-${dish.date}`}>
      <View style={styles.dishTop}>
        <View style={styles.flex}>
          <AppText weight="semibold" testID={`plan-dish-${dish.date}-name`}>
            {r.name}
          </AppText>
          <View style={styles.chips}>
            <View style={[styles.chip, styles.chipProtein]}>
              <AppText variant="caption" weight="semibold" tone="protein">
                {copy.weekPlan.protein(r.proteinG)}
              </AppText>
            </View>
            {r.minutes ? (
              <View style={styles.chip}>
                <AppText variant="caption" weight="semibold">
                  {copy.cook.minutes(r.minutes)}
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
        <Pressable
          testID={`plan-remove-${dish.date}`}
          accessibilityRole="button"
          accessibilityLabel={copy.weekPlan.remove(r.name)}
          hitSlop={size.hitSlop}
          onPress={() => {
            playHaptic('tick');
            void removeDish(today, dish.id);
          }}
          style={({ pressed }) => [styles.remove, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name="close" tint={color.textMuted} small />
        </Pressable>
      </View>
      {dish.cooked ? (
        <View style={styles.cookedRow} testID={`plan-cooked-${dish.date}`}>
          <Icon name="checkmark-circle" tint={color.gold} />
          <AppText weight="semibold" tone="gold">
            {copy.weekPlan.cooked}
          </AppText>
        </View>
      ) : (
        <View style={styles.actions}>
          <Pressable
            testID={`plan-cook-${dish.date}`}
            accessibilityRole="button"
            onPress={() => (forTable ? cookTonight(today, dish) : cookPlanned(today, dish))}
            style={({ pressed }) => [styles.cookButton, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cookFill}>
              <Icon name="flame" tint={color.onPrimary} small />
              <AppText weight="semibold" tone="onPrimary">
                {copy.weekPlan.cook}
              </AppText>
            </LinearGradient>
          </Pressable>
          {canSwap ? (
            <TextLink
              inline
              testID={`plan-swap-${dish.date}`}
              label={copy.weekPlan.swap}
              onPress={() => {
                playHaptic('tick');
                void swapPlanned(today, dish, candidates);
              }}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

function Picker({
  title,
  favorites,
  recipes,
  onPick,
  onCancel,
}: {
  title: string;
  favorites: readonly PlanRecipe[];
  recipes: readonly PlanRecipe[];
  onPick: (r: PlanRecipe) => void;
  onCancel: () => void;
}) {
  const option = (r: PlanRecipe, i: number, group: string) => (
    <Pressable
      key={`${group}-${i}-${r.name}`}
      testID={`plan-pick-${group}-${i}`}
      accessibilityRole="button"
      onPress={() => onPick(r)}
      style={({ pressed }) => [styles.option, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <AppText weight="semibold" style={styles.flex}>
        {r.name}
      </AppText>
      <AppText variant="small" weight="semibold" tone="protein">
        {copy.weekPlan.protein(r.proteinG)}
      </AppText>
    </Pressable>
  );
  return (
    <View style={styles.picker} testID="plan-picker">
      <AppText weight="semibold">{title}</AppText>
      {favorites.length ? (
        <>
          <AppText variant="caption" weight="semibold" tone="secondary">
            {copy.weekPlan.fromCookbook}
          </AppText>
          {favorites.map((r, i) => option(r, i, 'fav'))}
        </>
      ) : null}
      <AppText variant="caption" weight="semibold" tone="secondary">
        {copy.weekPlan.fromRecipes}
      </AppText>
      {recipes.map((r, i) => option(r, i, 'recipe'))}
      <TextLink inline testID="plan-pick-cancel" label={copy.weekPlan.cancel} onPress={onCancel} />
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  progress: { gap: spacing.xs },
  bar: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  barPlanned: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill, backgroundColor: color.proteinSoft },
  barCooked: { height: '100%', borderRadius: radius.pill },
  done: {
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    padding: spacing.lg,
  },
  days: { gap: spacing.md },
  day: { gap: spacing.xs },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderStyle: 'dashed',
    borderColor: color.border,
    paddingHorizontal: spacing.md,
  },
  dish: {
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  dishCooked: { borderColor: color.gold, backgroundColor: color.goldSoft },
  dishTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xxs },
  chip: { borderRadius: radius.pill, backgroundColor: color.surfaceRaised, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  chipProtein: { backgroundColor: color.proteinSoft },
  remove: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  cookedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  cookButton: { borderRadius: radius.pill, overflow: 'hidden' },
  cookFill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: size.touchMin, paddingHorizontal: spacing.lg },
  picker: {
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.md,
  },
}));
