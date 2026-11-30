// Home: the orb fills toward the max (or target), the protein ring, the streak
// flame and the swap counter, today's meals, the under-fueled nudge, the
// full-screen moments, and "What fits next?".
//
// Home makes ONE request per load (home_snapshot). Everything it shows is
// computed on the phone from that snapshot plus the outbox, with the shared
// rules in core/, so logging, editing and deleting update it instantly.

import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { addDays, toAppDay, weekStart } from '@core/days.ts';
import { computeHomeState, type HomeState } from '@core/homeState.ts';
import { emptyServerSnapshot, mergeLocal, toHabitSnapshot } from '@core/homeSnapshot.ts';
import { mealsOnDay } from '@core/meals.ts';
import type { Moment } from '@core/moments.ts';
import { safeFloorKcal } from '@core/nutrition.ts';
import type { WeeklyRecap } from '@core/recap.ts';
import type { CalorieState } from '@core/status.ts';
import { isUnderfueled, type UnderfueledNudge } from '@core/underfueled.ts';

import { track } from '@/analytics/index.ts';
import { appOpenStore, markMomentShown, useAppOpen } from '@/boot/appOpen.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Orb } from '@/components/Orb.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { StreakFlame } from '@/components/StreakFlame.tsx';
import { calorieLine, copy, proteinLine } from '@/copy/en-US.ts';
import { loadCachedHome, refreshHome, useHomeData } from '@/home/homeData.ts';
import { requestWhatFits } from '@/home/whatFitsApi.ts';
import { useNow } from '@/hooks/useNow.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { deleteMeal, editServings, lastLogStore, logMeal, momentTriggerStore } from '@/meals/mealActions.ts';
import { MomentHost } from '@/moments/MomentHost.tsx';
import { getOutbox, outboxReady, useOutboxVersion } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useStore } from '@/state/store.ts';
import { duration, spacing } from '@/theme/tokens.ts';

import { MealRow } from './MealRow.tsx';
import { NudgeCard } from './NudgeCard.tsx';
import { PortionSheet } from './PortionSheet.tsx';
import { WhatFitsCard, type WhatFitsState } from './WhatFitsCard.tsx';

/** Logs this phone has already reacted to (ripple + haptic play once per log). */
const reactedLogs = new Set<string>();
/** Freeze weeks already recorded from this phone. */
const recordedFreezes = new Set<string>();
/** Freezes older than this are history, not news. */
const FREEZE_RECORD_DAYS = 14;
const CLOCK_TICK_MS = 1000;

export function HomeScreen() {
  const profile = useProfile();
  const data = useHomeData();
  const outboxVersion = useOutboxVersion();
  const open = useAppOpen();
  const trigger = useStore(momentTriggerStore);
  const lastLog = useStore(lastLogStore);
  const nowMs = useNow(CLOCK_TICK_MS);
  const timeZone = deviceTimeZone();
  const appTime = toAppDay(nowMs, timeZone);
  const outbox = getOutbox();

  const [moment, setMoment] = useState<{ moment: Moment; recap: WeeklyRecap | null } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [whatFits, setWhatFits] = useState<WhatFitsState>({ kind: 'idle' });
  const [shownNudge, setShownNudge] = useState<UnderfueledNudge | null>(null);
  const [ripple, setRipple] = useState(0);
  const [loadedForOpen, setLoadedForOpen] = useState<number | null>(null);

  const merged = useMemo(
    () => mergeLocal(data.server ?? emptyServerSnapshot(new Date(0).toISOString()), outbox?.ops() ?? [], timeZone),
    // outboxVersion changes whenever the outbox does
    [data.server, outbox, outboxVersion, timeZone],
  );
  const habit = profile ? toHabitSnapshot(profile, merged) : null;
  const state: HomeState | null = habit
    ? computeHomeState(habit, appTime, { trigger: 'meal_changed', alreadyShownThisOpen: true })
    : null;
  const latest = useRef({ habit, appTime });
  latest.current = { habit, appTime };

  // The one request: on first load and on each new app open.
  useEffect(() => {
    void loadCachedHome();
  }, []);
  useEffect(() => {
    let active = true;
    void outboxReady()
      .then(() => refreshHome())
      .finally(() => {
        if (active) setLoadedForOpen(open.openId);
      });
    return () => {
      active = false;
    };
  }, [open.openId]);

  function show(next: Moment, recap: WeeklyRecap | null) {
    markMomentShown();
    setMoment({ moment: next, recap });
    const box = getOutbox();
    switch (next.type) {
      case 'milestone':
        box?.enqueue({ kind: 'milestone_shown', key: next.key });
        track('milestone_shown', { key: next.key });
        break;
      case 'protein_win':
        box?.enqueue({ kind: 'moment_seen', momentKind: 'protein_win', periodKey: next.date });
        track('protein_target_hit');
        break;
      case 'weekly_recap':
        box?.enqueue({ kind: 'moment_seen', momentKind: 'weekly_recap', periodKey: next.weekStart });
        track('recap_viewed');
        break;
      case 'checkin':
        break;
    }
  }

  // App open: at most one full-screen moment, once the open's request is back.
  const evaluatedOpen = useRef<number | null>(null);
  useEffect(() => {
    const { habit: h, appTime: t } = latest.current;
    if (!h || loadedForOpen !== open.openId || evaluatedOpen.current === open.openId) return;
    evaluatedOpen.current = open.openId;
    const result = computeHomeState(h, t, { trigger: 'app_open', alreadyShownThisOpen: appOpenStore.get().momentShown });
    if (result.moment) show(result.moment, result.recap);
  }, [loadedForOpen, open.openId]);

  // Right after a log (here or on another screen): milestone or protein win.
  useEffect(() => {
    const { habit: h, appTime: t } = latest.current;
    if (!trigger || !h) return;
    momentTriggerStore.set(null);
    const result = computeHomeState(h, t, { trigger: 'meal_logged', alreadyShownThisOpen: appOpenStore.get().momentShown });
    if (result.moment) show(result.moment, result.recap);
  }, [trigger]);

  // Every log gets an instant reaction: orb ripple, haptic, numbers counting.
  useEffect(() => {
    if (!lastLog || reactedLogs.has(lastLog.mealId)) return;
    reactedLogs.add(lastLog.mealId);
    setRipple((r) => r + 1);
    playHaptic('log');
  }, [lastLog]);

  // Record a freeze the first time this phone sees it spent.
  const freezeKey = state?.streak.freezesUsedOn.join(',') ?? '';
  useEffect(() => {
    if (!state || data.status !== 'ready' || !outbox) return;
    const since = addDays(appTime.date, -FREEZE_RECORD_DAYS);
    for (const day of state.streak.freezesUsedOn) {
      const week = weekStart(day);
      if (day < since || merged.freezeWeeks.has(week) || recordedFreezes.has(week)) continue;
      recordedFreezes.add(week);
      outbox.enqueue({ kind: 'freeze_used', weekStart: week, usedOn: day });
      track('streak_freeze_used');
    }
  }, [freezeKey, data.status]);

  // The under-fueled nudge: recorded as seen the first time it shows.
  const nudgeKey = state?.nudge ? `${state.nudge.day}:${state.nudge.when}` : '';
  useEffect(() => {
    if (!state?.nudge || !outbox || shownNudge?.day === state.nudge.day) return;
    setShownNudge(state.nudge);
    outbox.enqueue({ kind: 'moment_seen', momentKind: 'underfueled_nudge', periodKey: state.nudge.day });
    track('underfueled_nudge_shown', { when: state.nudge.when });
  }, [nudgeKey]);

  if (!profile || !state || !habit) return <Redirect href="/" />;

  const floor = safeFloorKcal(profile.sex);
  const dayOf = (date: string) => habit.days.find((d) => d.date === date);
  const nudge =
    state.nudge ?? (shownNudge && isUnderfueled(dayOf(shownNudge.day), floor) ? shownNudge : null);
  const todayMeals = mealsOnDay(merged.meals.values(), appTime.date, timeZone);
  const editing = editingId ? merged.meals.get(editingId) ?? null : null;

  async function onWhatFits() {
    track('what_fits_opened');
    setWhatFits({ kind: 'loading' });
    const response = await requestWhatFits({ kcal: state!.today.calories, proteinG: state!.today.proteinG });
    if (response.status === 'ok') setWhatFits({ kind: 'result', suggestion: response.suggestion, atMax: response.atMax });
    else if (response.status === 'limit') setWhatFits({ kind: 'limit', scope: response.scope });
    else setWhatFits({ kind: 'fallback' });
  }

  return (
    <View style={styles.root}>
      <Screen
        footer={
          <>
            <WhatFitsCard
              state={whatFits}
              onRetry={onWhatFits}
              onClose={() => setWhatFits({ kind: 'idle' })}
              onLog={(s) => {
                logMeal({
                  foodName: s.name,
                  portion: s.portion,
                  servings: 1,
                  caloriesPerServing: s.calories,
                  proteinGPerServing: s.protein_g,
                  isEstimate: true,
                  source: 'what_fits',
                });
                setWhatFits({ kind: 'idle' });
              }}
            />
            <PrimaryButton
              testID="what-fits-button"
              label={copy.whatFits.button}
              busy={whatFits.kind === 'loading'}
              busyLabel={copy.whatFits.finding}
              onPress={onWhatFits}
            />
            <View style={styles.row}>
              <View style={styles.flex}>
                <SecondaryButton testID="log-food" label={copy.home.logFood} onPress={() => router.push('/log')} />
              </View>
              <View style={styles.flex}>
                <SecondaryButton testID="swap-it" label={copy.home.swapIt} onPress={() => router.push('/swap')} />
              </View>
            </View>
          </>
        }
      >
        <View style={styles.header}>
          <AppText variant="headline" weight="bold" accessibilityRole="header">
            {copy.home.today}
          </AppText>
          <TextLink label={copy.home.settings} onPress={() => router.push('/settings')} testID="open-settings" />
        </View>

        <View style={styles.orb} accessible accessibilityLabel={calorieLine(state.calorie)} testID="calorie-status">
          <Orb fill={state.orb.fill} rippleKey={ripple}>
            <OrbLabel calorie={state.calorie} />
          </Orb>
          {state.calorie.kind === 'over' ? (
            <AppText tone="muted" align="center">
              {copy.calories.overAfter}
            </AppText>
          ) : null}
        </View>

        <View style={styles.stats}>
          <View style={styles.protein} accessible accessibilityLabel={proteinLine(state.protein)} testID="protein-status">
            <ProteinRing fill={state.proteinRingFill}>
              <RollingNumber value={Math.round(state.today.proteinG)} format={(n) => `${n}g`} variant="title" weight="bold" align="center" />
              <AppText variant="caption" tone="muted" align="center">
                {copy.protein.ringOf(state.targets.proteinG)}
              </AppText>
            </ProteinRing>
            <View style={styles.proteinText}>
              <AppText variant="small" tone="muted">
                {copy.home.proteinLabel}
              </AppText>
              <AppText variant="bodyLarge" weight="semibold">
                {proteinLine(state.protein)}
              </AppText>
            </View>
          </View>
          <View style={styles.side}>
            <StreakFlame
              testID="streak"
              count={state.streak.current}
              lit={state.streak.current > 0}
              label={copy.streak.days(state.streak.current)}
              note={
                state.streak.freezeUsedYesterday
                  ? copy.streak.freezeUsed
                  : state.streak.status === 'ended'
                    ? copy.streak.restart
                    : state.streak.status === 'none'
                      ? copy.streak.firstLight
                      : copy.streak.unit
              }
            />
            <View style={styles.swaps} accessible accessibilityLabel={copy.swaps.counter(state.swapCount)} testID="swap-counter">
              <RollingNumber value={state.swapCount} durationMs={duration.swapCounterTick} variant="title" weight="bold" />
              <AppText variant="small" tone="muted">
                {copy.swaps.label(state.swapCount)}
              </AppText>
            </View>
          </View>
        </View>

        {nudge ? <NudgeCard nudge={nudge} /> : null}


        <View style={styles.meals}>
          <AppText variant="small" weight="semibold" tone="muted">
            {copy.home.mealsTitle}
          </AppText>
          {todayMeals.length === 0 ? (
            <AppText tone="muted">{copy.home.noMealsYet}</AppText>
          ) : (
            todayMeals.map((meal) => (
              <MealRow
                key={meal.id}
                meal={meal}
                status={outbox?.mealStatus(meal.id, nowMs) ?? 'saved'}
                onEdit={() => setEditingId(meal.id)}
                onDelete={() => deleteMeal(meal.id)}
                onRetry={() => void getOutbox()?.retry()}
              />
            ))
          )}
        </View>
      </Screen>

      {editing ? (
        <PortionSheet meal={editing} onPick={(servings) => editServings(editing.id, servings)} onClose={() => setEditingId(null)} />
      ) : null}
      {moment ? <MomentHost moment={moment.moment} recap={moment.recap} onClose={() => setMoment(null)} /> : null}
    </View>
  );
}

function OrbLabel({ calorie }: { calorie: CalorieState }) {
  const big = (value: number) => <RollingNumber testID="orb-number" value={value} variant="display" weight="bold" align="center" />;
  switch (calorie.kind) {
    case 'under':
      return (
        <>
          {big(calorie.kcal)}
          <AppText variant="small" tone="muted" align="center">
            {copy.calories.underLabel}
          </AppText>
        </>
      );
    case 'over':
      return (
        <>
          {big(calorie.kcal)}
          <AppText variant="small" tone="muted" align="center">
            {copy.calories.overLabel}
          </AppText>
        </>
      );
    case 'to_target':
      return (
        <>
          {big(calorie.kcal)}
          <AppText variant="small" tone="muted" align="center">
            {copy.calories.toTargetLabel}
          </AppText>
        </>
      );
    case 'at_max':
      return (
        <AppText variant="title" weight="bold" align="center">
          {copy.calories.atMax}
        </AppText>
      );
    case 'target_reached':
      return (
        <AppText variant="title" weight="bold" align="center">
          {copy.calories.targetReached}
        </AppText>
      );
  }
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  orb: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.lg },
  protein: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  proteinText: { flex: 1, gap: spacing.xxs },
  side: { gap: spacing.md, alignItems: 'flex-start' },
  swaps: { gap: spacing.xxs },
  meals: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
