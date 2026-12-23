// Log food: four ways in (photo, search, barcode, type it in), then one confirm step.
// It opens on the camera. Your usuals sit right under it, then Talk to log
// (Stage 34, its own screen, since it logs several foods at once) and Eating out. ?q= starts a search (from a food Talk to log couldn't find).
// A snapped photo stays with the search until something is picked, then goes on
// the meal it's logged as (only on this phone, see photos/mealPhotos).
// Logging is optimistic: the meal is on Home the moment "Log it" is tapped,
// and saves in the background through the outbox. Opened with ?day= (from a
// day sheet, Stage 8) it adds a forgotten meal to that earlier day instead.

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MEAL_KINDS, type MealKind } from '@core/aiSchemas.ts';
import { isoWeekday, toAppDay } from '@core/days.ts';
import { canLogEarlierDay, earlierMealInstant } from '@core/earlierDay.ts';
import { emptyServerSnapshot, mergeLocal } from '@core/homeSnapshot.ts';
import type { LocalDate } from '@core/types.ts';
import { findUsuals, MAX_USUALS, type Usual } from '@core/usuals.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { type IconName } from '@/components/Icon.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { type ConfirmItem, fromPast, fromSearchResult } from '@/log/foods.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useMealPhotos } from '@/photos/mealPhotos.ts';
import { useSnappedPhoto } from '@/photos/useSnappedPhoto.ts';
import { SayHero } from '@/screens/voice/SayHero.tsx';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

import { BarcodePanel } from './BarcodePanel.tsx';
import { ConfirmMeal, useConfirmChoice } from './ConfirmMeal.tsx';
import { PhotoPanel } from './PhotoPanel.tsx';
import { PhotoStrip } from './PhotoStrip.tsx';
import { type SearchExtras, SearchPanel } from './SearchPanel.tsx';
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
  const { photo, setPhoto, setFresh, keep: keepSnapped } = useSnappedPhoto();
  const { keep: keepsPhotos } = useMealPhotos();
  const [typed, setTyped] = useState(EMPTY_DRAFT);
  const [choice, setChoice, resetChoice] = useConfirmChoice();
  const data = useHomeData();
  const ops = useOutboxOps();
  const earlier = earlierDay ? { day: earlierDay, atMs: earlierMealInstant(earlierDay, mealKind, timeZone) } : undefined;
  // Ranked once per visit, so the row never reshuffles under a finger: when the
  // screen opens, or when the numbers arrive if it's opened on its own (from the
  // widget, Siri or a link).
  const [openedAt] = useState(() => Date.now());
  const rank = () =>
    findUsuals([...mergeLocal(data.server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, timeZone).meals.values()], openedAt, timeZone, Infinity);
  const [past, setPast] = useState(rank);
  const [ranked, setRanked] = useState(data.server !== null);
  if (!ranked && data.server !== null) {
    setRanked(true);
    setPast(rank());
  }
  const usuals = past.slice(0, MAX_USUALS);

  function pick(next: ConfirmItem) {
    resetChoice();
    setItem(next);
  }

  const search: SearchExtras = {
    past,
    // As much as last time, ready to change.
    onPast: (food) => {
      setChoice({ portionIndex: 0, servings: food.servings });
      setItem(fromPast(food));
    },
    onType: (name) => {
      setTyped({ ...EMPTY_DRAFT, name });
      setMode('type');
    },
  };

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
    if (!meal) return;
    keepSnapped({ mealId: meal.id, name: meal.foodName, at: meal.loggedAt });
    goHome();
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
      // Its own key, so it always opens at the top.
      <Screen
        key="confirm"
        back={() => setItem(null)}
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
            ) : null}
          </>
        }
      >
        {earlierDay ? (
          <AppText weight="semibold" tone="accent" testID="earlier-note">
            {copy.log.addingTo(weekdayOf(earlierDay), copy.ideas.meals[mealKind].toLowerCase())}
          </AppText>
        ) : null}
        <ConfirmMeal item={item} choice={choice} onChange={setChoice} photo={photo} photoKept={keepsPhotos} onLeavePhotoOut={() => setPhoto(null)} />
      </Screen>
    );
  }

  return (
    <Screen key="ways" close={goHome}>
      <View style={styles.header}>
        <ScreenHeader title={earlierDay ? copy.log.earlierTitle(weekdayOf(earlierDay)) : copy.log.title} testID="log-title" />
        {earlierDay ? <AppText tone="secondary">{copy.log.earlierDetail(dayTitle(earlierDay))}</AppText> : null}
      </View>
      {earlierDay ? (
        <View style={styles.header}>
          <AppText variant="small" weight="semibold">
            {copy.log.earlierMeal}
          </AppText>
          <Segmented testID="earlier-meal" options={MEAL_KINDS.map((k) => ({ value: k, label: copy.ideas.meals[k] }))} value={mealKind} onChange={setMealKind} />
        </View>
      ) : null}
      <Segmented
        testID="log-mode"
        options={MODES.map((m) => ({ value: m, label: copy.log.modes[m], icon: MODE_ICON[m] }))}
        value={mode}
        onChange={setMode}
      />
      {photo && mode !== 'photo' ? <PhotoStrip photo={photo} onLeaveOut={() => setPhoto(null)} /> : null}
      {mode === 'photo' ? <PhotoPanel onPick={pick} photo={photo} onPhoto={setPhoto} onFresh={setFresh} isGuest={session.isGuest} search={search} /> : null}
      {mode === 'search' ? <SearchPanel {...search} onPick={(food) => pick(fromSearchResult(food))} autoFocus initialQuery={typeof params.q === 'string' ? params.q : ''} /> : null}
      {mode === 'barcode' ? <BarcodePanel onPick={pick} search={search} /> : null}
      {mode === 'type' ? <TypePanel draft={typed} onDraft={setTyped} onPick={pick} /> : null}
      <UsualsRow usuals={usuals} onLog={logUsual} />
      <LinkGroup>
        <SayHero
          testID="log-say"
          title={copy.voice.heroTitle}
          hint={copy.voice.heroHint}
          onPress={() => router.push(earlierDay ? { pathname: '/say', params: { day: earlierDay, meal: mealKind } } : '/say')}
        />
        {!earlierDay ? (
          <LinkRow
            testID="log-out"
            icon="restaurant-outline"
            title={copy.eatingOut.logTitle}
            line={copy.eatingOut.logHint}
            onPress={() => router.push({ pathname: '/out', params: { from: 'log' } })}
          />
        ) : null}
      </LinkGroup>
    </Screen>
  );
}

const styles = sheet(() => ({
  header: { gap: spacing.xs },
}));
