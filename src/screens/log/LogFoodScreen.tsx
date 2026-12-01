// Log food: three ways in (photo, search, barcode), then one confirm step.
// Logging is optimistic: the meal is on Home the moment "Log it" is tapped,
// and saves in the background through the outbox.

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { emptyServerSnapshot, mergeLocal } from '@core/homeSnapshot.ts';
import { findUsuals, type Usual } from '@core/usuals.ts';

import { useSession } from '@/auth/session.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Screen } from '@/components/Screen.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { type ConfirmItem, fromSearchResult } from '@/log/foods.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { spacing } from '@/theme/tokens.ts';

import { BarcodePanel } from './BarcodePanel.tsx';
import { ConfirmMeal, useConfirmChoice } from './ConfirmMeal.tsx';
import { PhotoPanel } from './PhotoPanel.tsx';
import { SearchPanel } from './SearchPanel.tsx';
import { UsualsRow } from './UsualsRow.tsx';

export type LogMode = 'photo' | 'search' | 'barcode';
const MODES: LogMode[] = ['photo', 'search', 'barcode'];
const MODE_ICON: Record<(typeof MODES)[number], IconName> = { photo: 'camera', search: 'search', barcode: 'barcode-outline' };

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function LogFoodScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const session = useSession();
  const [mode, setMode] = useState<LogMode>(MODES.includes(params.mode as LogMode) ? (params.mode as LogMode) : 'photo');
  const [item, setItem] = useState<ConfirmItem | null>(null);
  const [choice, setChoice, resetChoice] = useConfirmChoice();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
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
    });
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
    });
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
        <ConfirmMeal item={item} choice={choice} onChange={setChoice} />
      </Screen>
    );
  }

  return (
    <Screen footer={<TextLink label={copy.log.back} onPress={goHome} />}>
      <View style={styles.header}>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header">
          {copy.log.title}
        </AppText>
      </View>
      <UsualsRow usuals={usuals} onLog={logUsual} />
      <Segmented
        testID="log-mode"
        options={MODES.map((m) => ({ value: m, label: copy.log.modes[m], icon: MODE_ICON[m] }))}
        value={mode}
        onChange={setMode}
      />
      {mode === 'photo' ? <PhotoPanel onPick={pick} isGuest={session.isGuest} /> : null}
      {mode === 'search' ? <SearchPanel onPick={(food) => pick(fromSearchResult(food))} autoFocus /> : null}
      {mode === 'barcode' ? <BarcodePanel onPick={pick} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
});
