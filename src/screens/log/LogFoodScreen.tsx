// Log food: four ways in (photo, search, barcode, type it in), then one confirm step.
// Talk to log (Stage 34) sits on top as its own screen, since it logs several
// foods at once. ?q= starts a search (from a food Talk to log couldn't find).
// Logging is optimistic: the meal is on Home the moment "Log it" is tapped,
// and saves in the background through the outbox. Opened with ?day= (from a
// day sheet, Stage 8) it adds a forgotten meal to that earlier day instead.

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MEAL_KINDS, type MealKind } from '@core/aiSchemas.ts';
import { isoWeekday, toAppDay } from '@core/days.ts';
import { canLogEarlierDay, earlierMealInstant } from '@core/earlierDay.ts';
import { emptyServerSnapshot, mergeLocal } from '@core/homeSnapshot.ts';
import type { LocalDate } from '@core/types.ts';
import { findUsuals, type Usual } from '@core/usuals.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { type ConfirmItem, fromSearchResult } from '@/log/foods.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { SayHero } from '@/screens/voice/SayHero.tsx';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { BarcodePanel } from './BarcodePanel.tsx';
import { ConfirmMeal, useConfirmChoice } from './ConfirmMeal.tsx';
import { PhotoPanel } from './PhotoPanel.tsx';
import { SearchPanel } from './SearchPanel.tsx';
import { EMPTY_DRAFT, TypePanel } from './TypePanel.tsx';
import { UsualsRow } from './UsualsRow.tsx';

export type LogMode = 'photo' | 'search' | 'barcode' | 'type';
const MODES: LogMode[] = ['photo', 'search', 'barcode', 'type'];
const MODE_ICON: Record<(typeof MODES)[number], IconName> = { photo: 'camera', search: 'search', barcode: 'barcode-outline', type: 'create-outline' };

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

function weekdayOf(date: LocalDate) {
  return copy.weekdays[isoWeekday(date) - 1];
}

function dayTitle(date: LocalDate) {
  const [, month, day] = date.split('-').map(Number);
  return copy.days.title(weekdayOf(date), copy.monthsLong[month - 1], day);
}

export function LogFoodScreen() {
  const params = useLocalSearchParams<{ mode?: string; day?: string; q?: string }>();
  const session = useSession();
  const timeZone = useTimeZone();
  const [today] = useState(() => toAppDay(Date.now(), timeZone).date);
  const earlierDay = canLogEarlierDay(params.day, today) ? params.day : null;
  // A forgotten meal is rarely still on the plate, so an earlier day starts on search.
  const [mode, setMode] = useState<LogMode>(MODES.includes(params.mode as LogMode) ? (params.mode as LogMode) : earlierDay ? 'search' : 'photo');
  const [mealKind, setMealKind] = useState<MealKind>('lunch');
  const [item, setItem] = useState<ConfirmItem | null>(null);
  const [typed, setTyped] = useState(EMPTY_DRAFT);
  const [choice, setChoice, resetChoice] = useConfirmChoice();
  const data = useHomeData();
  const ops = useOutboxOps();
  const earlier = earlierDay ? { day: earlierDay, atMs: earlierMealInstant(earlierDay, mealKind, timeZone) } : undefined;
  // Ranked once per visit, so the row never reshuffles under a finger.
  const [usuals] = useState(() =>
    findUsuals(mergeLocal(data.server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, timeZone).meals.values(), Date.now(), timeZone),
  );

  function pick(next: ConfirmItem) {
    resetChoice();
    setItem(next);
  }

  function logIt() {
    if (!item) return;
    const portion = item.portions[choice.portionIndex] ?? item.portions[0];
    const meal = logMeal({
      foodName: item.name,
      portion: portion.label,
      servings: choice.servings,
      caloriesPerServing: portion.caloriesPerServing,
      proteinGPerServing: portion.proteinGPerServing,
      isEstimate: item.isEstimate,
      source: item.source,
      plants: item.plants,
      fiberGPerServing: portion.fiberGPerServing,
    }, earlier);
    if (meal) goHome();
  }

  /** A usual, logged again exactly as last time. */
  function logUsual(usual: Usual) {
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
    }, earlier);
    if (meal) goHome();
  }

  if (item) {
    return (
      <Screen
        footer={
          <>
            <PrimaryButton testID="log-it" label={copy.log.logIt} onPress={logIt} />
            {item.source === 'photo' ? (
              <TextLink
                label={copy.log.notRight}
                onPress={() => {
                  setItem(null);
                  setMode('search');
                }}
              />
            ) : (
              <TextLink label={copy.log.back} onPress={() => setItem(null)} />
            )}
          </>
        }
      >
        {earlierDay ? (
          <AppText weight="semibold" tone="accent" testID="earlier-note">
            {copy.log.addingTo(weekdayOf(earlierDay), copy.ideas.meals[mealKind].toLowerCase())}
          </AppText>
        ) : null}
        <ConfirmMeal item={item} choice={choice} onChange={setChoice} />
      </Screen>
    );
  }

  return (
    <Screen footer={<TextLink label={copy.log.back} onPress={goHome} />}>
      <View style={styles.header}>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header" testID="log-title">
          {earlierDay ? copy.log.earlierTitle(weekdayOf(earlierDay)) : copy.log.title}
        </AppText>
        {earlierDay ? <AppText tone="muted">{copy.log.earlierDetail(dayTitle(earlierDay))}</AppText> : null}
      </View>
      {earlierDay ? (
        <View style={styles.header}>
          <AppText variant="small" weight="semibold">
            {copy.log.earlierMeal}
          </AppText>
          <Segmented testID="earlier-meal" options={MEAL_KINDS.map((k) => ({ value: k, label: copy.ideas.meals[k] }))} value={mealKind} onChange={setMealKind} />
        </View>
      ) : null}
      <SayHero
        testID="log-say"
        title={copy.voice.heroTitle}
        hint={copy.voice.heroHint}
        onPress={() => router.push(earlierDay ? { pathname: '/say', params: { day: earlierDay, meal: mealKind } } : '/say')}
      />
      {!earlierDay ? (
        <Pressable
          testID="log-out"
          accessibilityRole="button"
          accessibilityLabel={`${copy.eatingOut.logTitle} ${copy.eatingOut.logHint}`}
          onPress={() => router.push({ pathname: '/out', params: { from: 'log' } })}
          style={({ pressed }) => [styles.out, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <View style={styles.outIcon}>
            <Icon name="restaurant" tint={color.protein} small />
          </View>
          <View style={styles.outText}>
            <AppText weight="extrabold">{copy.eatingOut.logTitle}</AppText>
            <AppText variant="small" tone="muted">
              {copy.eatingOut.logHint}
            </AppText>
          </View>
          <Icon name="chevron-forward" tint={color.protein} small />
        </Pressable>
      ) : null}
      <UsualsRow usuals={usuals} onLog={logUsual} />
      <Segmented
        testID="log-mode"
        options={MODES.map((m) => ({ value: m, label: copy.log.modes[m], icon: MODE_ICON[m] }))}
        value={mode}
        onChange={setMode}
      />
      {mode === 'photo' ? <PhotoPanel onPick={pick} isGuest={session.isGuest} /> : null}
      {mode === 'search' ? <SearchPanel onPick={(food) => pick(fromSearchResult(food))} autoFocus initialQuery={typeof params.q === 'string' ? params.q : ''} /> : null}
      {mode === 'barcode' ? <BarcodePanel onPick={pick} /> : null}
      {mode === 'type' ? <TypePanel draft={typed} onDraft={setTyped} onPick={pick} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  out: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.proteinSoft,
    backgroundColor: color.surfaceRaised,
  },
  outIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: color.proteinSoft },
  outText: { flex: 1, gap: spacing.xxs },
});
