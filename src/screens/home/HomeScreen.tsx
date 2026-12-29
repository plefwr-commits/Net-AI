// Home: the orb fills toward the max (or target), the protein ring, the streak
// flame and the swap counter, today's meals, the under-fueled nudge, the
// full-screen moments, and "What fits next?".
//
// Home makes ONE request per load (home_snapshot). Everything it shows is
// computed on the phone from that snapshot plus the outbox, with the shared
// rules in core/, so logging, editing and deleting update it instantly.

import { Redirect, router, useIsFocused } from 'expo-router';
import { type ReactNode, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { addDays, dayNumber as dayIndex, isoWeekday, toAppDay, weekStart } from '@core/days.ts';
import { easyAddsFor, plantsAvoided } from '@core/plants.ts';
import { computeHomeState, type HomeState } from '@core/homeState.ts';
import { emptyServerSnapshot, mergeLocal, toHabitSnapshot } from '@core/homeSnapshot.ts';
import { mealCalories, mealProtein, mealsOnDay } from '@core/meals.ts';
import type { Moment } from '@core/moments.ts';
import { safeFloorKcal } from '@core/nutrition.ts';
import type { WeeklyRecap } from '@core/recap.ts';
import type { CalorieState } from '@core/status.ts';
import { chooseCoach } from '@core/coach.ts';
import { weekOrbs } from '@core/dayOrbs.ts';
import { slotName } from '@core/mealSlots.ts';
import { tonightOf } from '@core/dinner.ts';
import { dishOn, slotForMeal } from '@core/weekPlan.ts';
import { missionFor, missionProgress, sleepNeed } from '@core/dayCheckin.ts';
import { babyNeeds } from '@core/baby.ts';
import { ageOn, pregnancyQuestionApplies } from '@core/eligibility.ts';
import { partOfDay, withName } from '@core/personal.ts';
import { badgesFor, badgeStats } from '@core/badges.ts';
import { levelFor, allXp } from '@core/levels.ts';
import { riskyDish } from '@core/safeFoods.ts';
import { periodSoon } from '@core/cycle.ts';
import { hardDay } from '@core/kindness.ts';
import { steadyDishes } from '@core/recovery.ts';
import { paceApplies } from '@core/pace.ts';
import { targetRangeKg } from '@core/targetWeight.ts';
import { isUnderfueled, type UnderfueledNudge } from '@core/underfueled.ts';
import { DEFAULT_BURN_SHARE, workoutBonusKcal } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
import { appOpenStore, markMomentShown, useAppOpen } from '@/boot/appOpen.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { EnergyRings } from '@/components/EnergyRings.tsx';
import { LevelBadge } from '@/components/LevelBadge.tsx';
import { LiquidOrb } from '@/components/LiquidOrb.tsx';
import { BesideRings } from '@/components/PageFlowers.tsx';
import { type Delta, FloatingDelta } from '@/components/FloatingDelta.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LinkGroup } from '@/components/LinkRow.tsx';
import { Pulse } from '@/components/Pulse.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { FlameIcon, flameTier } from '@/components/StreakFlame.tsx';
import { cookRecipe } from '@/cook/cookRecipe.ts';
import { calorieLine, copy, distanceBestLine, formatNumber, levelName, proteinLine } from '@/copy/en-US.ts';
import { levelUpStore, noteLevel, noteXp, xpGainStore } from '@/levels/levelState.ts';
import { badgeQueueStore, keptBadgesStore, noteBadges, shiftBadgeQueue } from '@/badges/badgeState.ts';
import { THEME_UNLOCK_LEVEL } from '@/theme/look.ts';
import { giftReadyStore, openedDays, openNext } from '@/rewards/gifts.ts';
import { useGift } from '@/rewards/useGift.ts';
import { gardenNow, gardenStageStore, newPlantCount, noteGarden } from '@/garden/garden.ts';
import { GardenCard, GardenStrip } from '@/screens/garden/GardenHome.tsx';
import { feelNow, useFeel } from '@/feel/feel.ts';
import { helpTopicsFor } from '@core/feelGood.ts';
import { useKind } from '@/kind/kind.ts';
import { appScore, daysToScore } from '@/health/score.ts';
import { askAboutHelp, feelGoodOn, inHerStage, isExpecting, nightsOf, useFeelGood } from '@/feelGood/feelGood.ts';
import { foodsNow } from '@/feelGood/today.ts';
import { FeelGoodCard } from '@/screens/feelGood/FeelGoodCard.tsx';
import { HelpAskCard } from '@/screens/feelGood/HelpAskCard.tsx';
import { KindCard } from '@/screens/kind/KindCard.tsx';
import { FeelCard } from '@/screens/feel/FeelCard.tsx';
import { feelSlot, PLANTS_A_DAY, STEADY_MEALS } from '@core/feel.ts';
import { applyStage, followedBaby, useBaby } from '@/baby/baby.ts';
import { useHerMeals } from '@/meal/herMeals.ts';
import { herSetup } from '@/meal/mealsNow.ts';
import { useMove } from '@/move/move.ts';
import { WeekStrip } from '@/screens/gentleWeek/WeekStrip.tsx';
import { MovesRow } from '@/screens/moves/MovesRow.tsx';
import { MealsRow } from '@/screens/plates/MealsRow.tsx';
import { useCalm } from '@/calm/calm.ts';
import { CareCard, FullnessCard } from '@/screens/calm/CalmCards.tsx';
import { useGlp1Now } from '@/glp1/glp1Now.ts';
import { Glp1Card } from '@/screens/glp1/Glp1Card.tsx';
import { followedCycle, monthDay, useCycle } from '@/cycle/cycle.ts';
import { babySaid, bodyToday } from '@/feelGood/body.ts';
import { changeNow } from '@/perimenopause/changeNow.ts';
import { followsChange, useChanges } from '@/perimenopause/perimenopause.ts';
import { BabyCard } from '@/screens/baby/BabyCard.tsx';
import { ChangeCard } from '@/screens/perimenopause/ChangeCard.tsx';
import { CycleCard } from '@/screens/cycle/CycleCard.tsx';
import { useRecoveryNow } from '@/recovery/recoveryNow.ts';
import { MuscleCard } from '@/screens/recovery/MuscleCard.tsx';
import { RecoveryCard } from '@/screens/recovery/RecoveryCard.tsx';
import { fullnessDue } from '@core/fullness.ts';
import { currentUserId } from '@/auth/session.ts';
import { loadCoachMemory, memoryPicks, notesDue, useCoachMemory } from '@/coach/coachMemory.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { homeDataStore, loadCachedHome, refreshHome, shownNudgeStore } from '@/home/homeData.ts';
import { heroDiameter } from '@/home/heroSize.ts';
import { requestWhatFits } from '@/home/whatFitsApi.ts';
import { fitFromHouse } from '@/ideas/house.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useDaySheet } from '@/days/useDaySheet.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { deleteMeal, editServings, lastLogStore, logMeal, momentTriggerStore } from '@/meals/mealActions.ts';
import { MomentHost } from '@/moments/MomentHost.tsx';
import { momentStore, type ShownCheckin } from '@/moments/momentStore.ts';
import { getOutbox, outboxReady, useOutboxOps } from '@/offline/index.ts';
import { dismissNudge, loadNudge, useNudgeDismissed } from '@/personal/nudge.ts';
import { useProfile } from '@/profile/profile.ts';
import { createStore, useStore } from '@/state/store.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, radius, size, spacing, type ThemeName, themes, wornLook } from '@/theme/tokens.ts';

import { savePreferences } from '@/settings/preferences.ts';

import { useWeekTests } from '@/why/weekTests.ts';
import { deleteWorkout, lastWorkoutStore, newBestStore } from '@/workouts/workoutActions.ts';

import { MealRow } from './MealRow.tsx';
import { WorkoutRow } from './WorkoutRow.tsx';
import { NudgeCard } from './NudgeCard.tsx';
import { CoachLine } from './CoachLine.tsx';
import { DaySheetHost } from './DaySheetHost.tsx';
import { ScorePeek } from '@/screens/health/ScoreCard.tsx';

import { CookCard } from './CookCard.tsx';
import { PowerRow } from './PowerRow.tsx';
import { usePlan, usePlanLoaded } from '@/cook/weekPlan.ts';
import { useDinner } from '@/dinner/dinner.ts';
import { dinnerAsk, useDinnerShows } from '@/dinner/useDinnerAsk.ts';
import { checkinStore, useCheckins } from '@/checkin/dayCheckin.ts';
import { stepsOn, useHealth, useHealthSync } from '@/health/health.ts';
import { useWrappedSeen, wrappedCardDue, wrappedFor } from '@/wrapped/weekWrapped.ts';
import { WrappedHomeCard } from '@/screens/wrapped/WeekWrappedScreen.tsx';
import { GiftCard } from '@/screens/rewards/GiftCard.tsx';
import { GiftMomentHost } from '@/screens/rewards/GiftMoment.tsx';
import { noteSeasonTier, seasonNow, trophyStore } from '@/seasons/seasonState.ts';
import { CHEER_ICON, CrewHomeCard } from '@/screens/crew/CrewScreen.tsx';
import { CoachButton } from '@/screens/coach/CoachScreen.tsx';
import { crewCheerStore, loadCrewMemory, pushCrewStatus, refreshCrew, useCrew } from '@/crews/crews.ts';
import { myCrewStatus } from '@/crews/myStatus.ts';
import { useTaste } from '@/learn/taste.ts';
import { dayPart, type FeedKey, feedOrder } from '@/home/feedOrder.ts';
import { scoreOn } from '@/recap/dayRecap.ts';
import { insightsFor, isNew } from '@/screens/learned/LearnedScreen.tsx';
import { DayScoreCard, YESTERDAY_UNTIL_MINUTES } from './DayScoreCard.tsx';
import { CheckinPromptCard, MissionCard } from './MissionCard.tsx';
import { HealthConnectCard } from '@/screens/health/HealthSync.tsx';
import { NoticedCard } from './NoticedCard.tsx';
import { NowFeed } from './NowFeed.tsx';
import { DinnerAskCard, PlanLink, TonightCard } from './TonightCard.tsx';
import { CelebrationToast } from './CelebrationToast.tsx';
import { WeekOrbs } from './WeekOrbs.tsx';
import { PaceCard } from './PaceCard.tsx';
import { StatTile } from './StatTile.tsx';
import { PortionSheet } from './PortionSheet.tsx';
import { WhatFitsCard, type WhatFitsState } from './WhatFitsCard.tsx';
import { homeDropStep, PriceDropCard } from '@/screens/plus/PriceDropCard.tsx';
import { usePlus } from '@/plus/plus.ts';
import { FIRST_WEEK_DAYS, tipNow, type UnlockKey, unlockDay } from '@core/firstWeek.ts';
import { CARD_UNLOCK, celebrateFirstWeek, openNextEarly, skipToEverything, useFirstWeek, useNewHere } from '@/firstWeek/firstWeek.ts';
import { openGuide } from '@/firstWeek/tour.ts';
import { FirstWeekCard } from '@/screens/firstWeek/FirstWeekCard.tsx';
import { UnlockMoment } from '@/screens/firstWeek/UnlockMoment.tsx';
import { COMEBACK_XP, comebackNow, finishDue, welcomeDue } from '@core/comeback.ts';
import { celebrated, useComebackRecord, welcomed } from '@/comeback/comeback.ts';
import { ComebackCard } from '@/screens/comeback/ComebackCard.tsx';
import { RelightMoment } from '@/screens/comeback/RelightMoment.tsx';
import { earnedDue, savedDue, towardNext } from '@core/freezes.ts';
import { FREEZE_EVERY, FREEZE_MAX } from '@core/streak.ts';
import { currentTest, testNow } from '@core/weekTest.ts';
import { FreezeCrystals } from '@/components/FreezeCrystal.tsx';
import { earnedShown, savedShown, useFreezeRecord } from '@/freezes/freezes.ts';
import { FreezeSavedMoment } from '@/screens/freezes/FreezeSavedMoment.tsx';
import { quickAddStore } from '@/navigation/quickAdd.ts';

/** Logs this phone has already reacted to (ripple + haptic play once per log). */
const reactedLogs = new Set<string>();
/** Counts those reactions; each new count pulses the rings. */
const logReactions = createStore(0);
/** The meal or workout behind the latest reaction (its numbers float up off the rings). */
const reactedMealStore = createStore<string | null>(null);
/** Freeze weeks already recorded from this phone. */
const recordedFreezes = new Set<string>();
/** Dinner is handled: when Today brings up dinner, in app-day minutes. */
const DINNER_FROM = 14 * 60;
const DINNER_UNTIL = 22 * 60;
/** The Pace Dial card appears after this many days with a log. */
const PACE_CARD_AFTER_DAYS = 3;
/** Freezes older than this are history, not news. */
const FREEZE_RECORD_DAYS = 14;
/** The clock ticks each second for "Still saving"; everything else moves by the minute. */
const CLOCK_TICK_MS = 1000;
const MINUTE_MS = 60_000;
/** Home asks for the crew again when it comes back after this long (Stage 30). */
const CREW_REFRESH_MS = 5 * 60_000;
/** How long after a log its "+XP" chip may still join the floating numbers. */
const XP_CHIP_MS = 3000;

/** "What should I eat?", for the people who have it. It works out which of its pages to open on. */
const openEat = () => router.push('/eat');

export function HomeScreen() {
  const profile = useProfile();
  const { height } = useWindowDimensions();
  const hero = heroDiameter(height);
  // In a phone's browser the page is short: the main button comes before the fiber and plants.
  const short = height < size.homeShortUnder;
  const nudgeDismissed = useNudgeDismissed();
  const data = useStore(homeDataStore);
  const ops = useOutboxOps();
  const open = useAppOpen();
  const trigger = useStore(momentTriggerStore);
  const lastLog = useStore(lastLogStore);
  const lastWorkout = useStore(lastWorkoutStore);
  // Covered by another screen, Home stops its clock and its liquid animations.
  const focused = useIsFocused();
  const nowMs = useNow(CLOCK_TICK_MS, focused);
  const [refreshing, setRefreshing] = useState(false);
  const timeZone = useTimeZone();
  // Home's rules work by the minute, so they only rerun when the minute changes.
  const appTime = toAppDay(nowMs - (nowMs % MINUTE_MS), timeZone);
  const outbox = getOutbox();

  const moment = useStore(momentStore);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Cook this: the recipe being cooked, in its sheet.
  useEffect(() => {
    void loadNudge();
  }, []);
  // A day's sheet, from the week orbs (and back on the day a forgotten meal was just added to).
  const daySheet = useDaySheet(focused);
  const shownDay = daySheet.shownDay;
  const xpGain = useStore(xpGainStore);
  const levelUp = useStore(levelUpStore);
  const keptBadges = useStore(keptBadgesStore);
  const badgeQueue = useStore(badgeQueueStore);
  const giftReady = useStore(giftReadyStore);
  const gardenStage = useStore(gardenStageStore);
  const feelData = useFeel();
  // Women part 1: the feel-good check-in, on for women until they turn it off.
  const feelGood = useFeelGood();
  const kind = useKind();
  const weekTests = useWeekTests();
  const feelGoodShows = profile !== null && feelGoodOn(feelGood.on, profile.sex);
  const calm = useCalm();
  const trophyWon = useStore(trophyStore);
  const crewCheers = useStore(crewCheerStore);
  const crew = useCrew();
  // Stage 50: a Plus price drop to claim.
  const plus = usePlus(nowMs);
  // Stage 54: the first week. The games that are here so far, and one opened early to celebrate.
  const appDate = appTime.date;
  const firstWeek = useFirstWeek(appDate);
  const newHere = useNewHere(appDate);
  const giftsOpen = firstWeek.open.has('quests');
  const wrappedOpen = firstWeek.open.has('wrapped');
  const [earlyKey, setEarlyKey] = useState<UnlockKey | null>(null);
  const newBest = useStore(newBestStore);
  const [whatFits, setWhatFits] = useState<WhatFitsState>({ kind: 'idle' });
  const shownNudge = useStore(shownNudgeStore);
  const ripple = useStore(logReactions);
  const reactedMealId = useStore(reactedMealStore);
  const [loadedForOpen, setLoadedForOpen] = useState<number | null>(null);
  // Stage 39: a gold dot on the coach when Sunday notes are ready.
  const coachMemory = useCoachMemory();
  const signedIn = currentUserId();
  useEffect(() => {
    void loadCoachMemory();
  }, [signedIn]);

  const merged = useMemo(
    () => mergeLocal(data.server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, timeZone),
    [data.server, ops, timeZone],
  );
  // The app day Setup finished, in today's time zone (no check-in that day).
  const signupDay = profile?.createdAt ? toAppDay(profile.createdAt, timeZone).date : null;
  const habit = profile ? toHabitSnapshot(profile, merged, signupDay) : null;
  const state: HomeState | null = habit
    ? computeHomeState(habit, appTime, { trigger: 'meal_changed', alreadyShownThisOpen: true })
    : null;

  // Stage 55: welcome back. Away or on a comeback run, from the days with a meal (real data only, never during the
  // first week). The welcome plays once per comeback, ahead of the open's moment, which waits for it.
  const comebackRecord = useComebackRecord();
  const daysLogged = merged.days.filter((d) => d.mealCount > 0).map((d) => d.date);
  const comeback = comebackNow(daysLogged, appDate);
  const comebackOn = data.status === 'ready' && !firstWeek.card && comeback.state !== 'none';
  const welcomeWaiting = comebackOn && comebackRecord !== null && welcomeDue(comeback, comebackRecord, appDate);
  // Stage 56: streak freezes. A freeze that just saved the streak gets its moment on the next open (from real data, ahead
  // of the open's moment, which waits for it, like the welcome back); a freeze earned today gets a toast.
  const freezeRecord = useFreezeRecord();
  const freezeReady = data.status === 'ready' && state !== null && freezeRecord !== null;
  const savedDay = freezeReady && !welcomeWaiting ? savedDue(state.streak, freezeRecord, appDate) : null;
  const savedWaiting = savedDay !== null;
  const earnedToast = freezeReady && earnedDue(state.streak, freezeRecord, appDate);

  // The one request: on first load and on each new app open.
  useEffect(() => {
    void loadCachedHome();
  }, []);
  // Stage 54: a new game is celebrated once the open's request is back and its moment (if any) is up.
  const [unlockGate, setUnlockGate] = useState<number | null>(null);
  useEffect(() => {
    if (loadedForOpen !== open.openId) return;
    const timer = setTimeout(() => setUnlockGate(open.openId), duration.unlockWait);
    return () => clearTimeout(timer);
  }, [loadedForOpen, open.openId]);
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

  function show(next: Moment, recap: WeeklyRecap | null, checkin: ShownCheckin | null = null) {
    markMomentShown();
    momentStore.set({ moment: next, recap, checkin });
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
        // Saying "ran light" here stands in for the Stage 1 "Yesterday" nudge, which then never shows.
        if (checkin?.content.yesterday.kind === 'light') {
          box?.enqueue({ kind: 'moment_seen', momentKind: 'underfueled_nudge', periodKey: addDays(next.date, -1) });
        }
        track('checkin_shown', { line: checkin?.content.yesterday.kind ?? 'fresh' });
        break;
    }
  }

  // Effects below react to one change each; these read the latest render's data.
  const evaluateMoment = useEffectEvent((trigger: 'app_open' | 'meal_logged') => {
    if (!habit) return;
    const result = computeHomeState(habit, appTime, { trigger, alreadyShownThisOpen: appOpenStore.get().momentShown });
    // The morning's first open uses the check-in up, shown or not.
    if (trigger === 'app_open' && result.checkinDue) {
      getOutbox()?.enqueue({ kind: 'moment_seen', momentKind: 'checkin', periodKey: appTime.date });
    }
    const checkin: ShownCheckin | null = result.checkin
      ? { content: result.checkin, targets: result.targets, streak: result.streak.current }
      : null;
    if (result.moment) show(result.moment, result.recap, checkin);
  });

  // App open: at most one full-screen moment, once the open's request is back.
  const evaluatedOpen = useRef<number | null>(null);
  const hasHabit = habit !== null;
  useEffect(() => {
    if (!hasHabit || loadedForOpen !== open.openId || evaluatedOpen.current === open.openId || welcomeWaiting || savedWaiting) return;
    evaluatedOpen.current = open.openId;
    evaluateMoment('app_open');
  }, [hasHabit, loadedForOpen, open.openId, welcomeWaiting, savedWaiting]);

  // Right after a log (here or on another screen): milestone or protein win.
  useEffect(() => {
    if (!trigger || !hasHabit) return;
    momentTriggerStore.set(null);
    evaluateMoment('meal_logged');
  }, [trigger, hasHabit]);

  // Every log gets an instant reaction: orb ripple, haptic, numbers counting.
  const reactToLog = useEffectEvent((mealId: string) => {
    if (reactedLogs.has(mealId)) return;
    reactedLogs.add(mealId);
    reactedMealStore.set(mealId);
    logReactions.set((n) => n + 1);
    playHaptic('log');
    playSound('log');
  });
  const lastLogId = lastLog?.mealId;
  useEffect(() => {
    if (lastLogId) reactToLog(lastLogId);
  }, [lastLogId]);
  // A workout gets the same pulse; its chip says how much room it added.
  const lastWorkoutId = lastWorkout?.workoutId;
  useEffect(() => {
    if (lastWorkoutId) reactToLog(lastWorkoutId);
  }, [lastWorkoutId]);

  // Record a freeze the first time this phone sees it spent.
  const recordFreezes = useEffectEvent(() => {
    if (!state || !outbox) return;
    const since = addDays(appTime.date, -FREEZE_RECORD_DAYS);
    for (const day of state.streak.freezesUsedOn) {
      const week = weekStart(day);
      if (day < since || merged.freezeWeeks.has(week) || recordedFreezes.has(week)) continue;
      recordedFreezes.add(week);
      outbox.enqueue({ kind: 'freeze_used', weekStart: week, usedOn: day });
      track('streak_freeze_used');
    }
  });
  const freezeKey = state?.streak.freezesUsedOn.join(',') ?? '';
  const serverReady = data.status === 'ready';
  useEffect(() => {
    if (serverReady && freezeKey) recordFreezes();
  }, [freezeKey, serverReady]);

  // The under-fueled nudge: recorded as seen the first time it shows.
  const markNudgeShown = useEffectEvent((nudge: UnderfueledNudge) => {
    if (!outbox || shownNudgeStore.get()?.day === nudge.day) return;
    shownNudgeStore.set(nudge);
    outbox.enqueue({ kind: 'moment_seen', momentKind: 'underfueled_nudge', periodKey: nudge.day });
    track('underfueled_nudge_shown', { when: nudge.when });
  });
  const nudgeDay = state?.nudge?.day;
  const nudgeWhen = state?.nudge?.when;
  useEffect(() => {
    if (nudgeDay && nudgeWhen) markNudgeShown({ day: nudgeDay, when: nudgeWhen });
  }, [nudgeDay, nudgeWhen]);

  // The one-time pace card: Lose and Gain, no target yet, never dismissed, 3+ days with a log.
  const showPaceCard =
    profile !== null &&
    paceApplies(profile) &&
    profile.targetWeightKg === null &&
    !profile.paceCardDismissed &&
    targetRangeKg(profile.goal, profile.weightKg, profile.heightCm) !== null &&
    merged.days.filter((d) => d.mealCount > 0).length >= PACE_CARD_AFTER_DAYS;
  useEffect(() => {
    if (!showPaceCard || appOpenStore.get().paceCardCounted) return;
    appOpenStore.set((prev) => ({ ...prev, paceCardCounted: true }));
    track('pace_card_shown');
  }, [showPaceCard, open.openId]);

  // The coach line: chosen once per app day from the user's own logs, then kept.
  const coach =
    state && habit
      ? chooseCoach({
          today: appTime.date,
          timeZone,
          days: merged.days,
          meals: [...merged.meals.values()],
          proteinTargetG: state.targets.proteinG,
          swapCount: state.swapCount,
          shown: merged.coachShown,
        })
      : null;
  const recordCoach = useEffectEvent(() => {
    if (!coach?.record || merged.coachShown.has(appTime.date)) return;
    getOutbox()?.enqueue({ kind: 'coach_shown', date: appTime.date, templateKey: coach.pick.key });
    track('coach_line_shown', { template: coach.pick.key });
  });
  // Only from the day's real data (the open's request is back), never from a stale cache.
  const coachToRecord = coach?.record && serverReady ? coach.pick.key : null;
  const today = appTime.date;
  useEffect(() => {
    if (coachToRecord) recordCoach();
  }, [coachToRecord, today]);

  // Levels: XP from all the days Home knows (meals, protein, swaps and Power Ups). A rise after the first value is a
  // gain (the floating "+XP"); a new level is celebrated once, from real data.
  const xp = allXp(merged);
  const level = levelFor(xp).level;
  useEffect(() => {
    noteXp(xp);
  }, [xp]);
  useEffect(() => {
    if (serverReady) void noteLevel(currentUserId(), level);
  }, [level, serverReady]);

  // Stage 28: this season's points, from the same days. Each new trophy is celebrated once, from real data.
  const season = state ? seasonNow(appTime.date, merged, state, timeZone) : null;
  const seasonNumber = season?.season.number ?? 0;
  const seasonTier = season?.tier.tier ?? 0;
  // Stage 54: not before Seasons open (the first look after that is the baseline).
  const seasonKey = serverReady && seasonNumber > 0 && wrappedOpen ? `${seasonNumber}:${seasonTier}` : '';
  const recordSeason = useEffectEvent(() => {
    void noteSeasonTier(currentUserId(), seasonNumber, seasonTier);
  });
  useEffect(() => {
    if (seasonKey) recordSeason();
  }, [seasonKey]);

  // Stage 30: the crew. Asked for only when this phone is in one (on open, and
  // when Home comes back after a minute), and this phone's day shared with it.
  useEffect(() => {
    void loadCrewMemory();
  }, []);
  const crewInCrew = crew.inCrew;
  const crewStale = focused && serverReady && crewInCrew && nowMs - crew.loadedAt > CREW_REFRESH_MS;
  useEffect(() => {
    if (crewStale) void refreshCrew();
  }, [crewStale]);
  const crewStatusKey = state && serverReady && crewInCrew ? JSON.stringify(myCrewStatus(appTime.date, merged, state, timeZone)) : null;
  useEffect(() => {
    if (crewStatusKey && state) void pushCrewStatus(myCrewStatus(appTime.date, merged, state, timeZone));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crewStatusKey]);

  // Badges: from all-time days, never taking back a tier already shown. New
  // tiers are celebrated one at a time (after any level-up), from real data.
  const badges = badgesFor(
    badgeStats({
      days: merged.days,
      proteinTargetG: state?.targets.proteinG ?? 0,
      swapCount: merged.swapCount,
      bestStreak: state?.streak.best ?? 0,
      powerUps: merged.workoutDays.reduce((n, d) => n + d.count, 0),
    }),
    keptBadges,
  );
  const badgesKey = badges.map((b) => b.tier).join('');
  const recordBadges = useEffectEvent(() => {
    void noteBadges(currentUserId(), badges);
  });
  useEffect(() => {
    if (serverReady) recordBadges();
  }, [badgesKey, serverReady]);

  // Stage 21: what the app learned, and the first insight not seen yet.
  const learning = useTaste();
  // Stage 23: today's check-in and its mission, or the question if it isn't done yet.
  const checkins = useCheckins();
  const todayCheckin = checkins[appTime.date] ?? null;
  const checkinsLoaded = useStore(checkinStore, (c) => c.userId !== null);
  // Stage 26: live steps from Apple Health or Health Connect.
  const health = useHealth();
  useHealthSync(appTime.date);
  const stepsToday = stepsOn(health, appTime.date);
  // Stage 27: the week's story, from Sunday evening to Tuesday, until it's been watched.
  const wrappedSeen = useWrappedSeen();
  const weekWrapped = (() => {
    if (!state || !profile || !wrappedSeen.loaded || !wrappedCardDue(appTime.minutes, isoWeekday(appTime.date))) return null;
    const w = wrappedFor({ profile, merged, state, timeZone, nowMs, checkins });
    return w.daysLogged > 0 && !wrappedSeen.weeks.includes(w.weekStart) ? w : null;
  })();
  const dayMission = (() => {
    if (!todayCheckin || !state || !profile) return null;
    const mission = missionFor({
      dayType: todayCheckin.dayType,
      age: ageOn(profile.birthDate, appTime.date),
      gentle: profile.pregnantOrBreastfeeding,
      proteinTargetG: state.targets.proteinG,
      wakeMinutes: todayCheckin.wakeMinutes,
      sleepIdeal: sleepNeed(ageOn(profile.birthDate, appTime.date)).ideal,
    });
    const moveMinutes = [...merged.workouts.values()].filter((w) => w.date === appTime.date).reduce((n, w) => n + w.minutes, 0);
    const proteinG = Math.round(mealsOnDay([...merged.meals.values()], appTime.date, timeZone).reduce((n, m) => n + mealProtein(m), 0));
    return { mission, moveMinutes, proteinG, items: missionProgress({ mission, stepsDone: todayCheckin.stepsDone, moveMinutesToday: moveMinutes, proteinToday: proteinG, stepsToday }) };
  })();
  const askSleep = !todayCheckin && appTime.minutes < 20 * 60 && checkinsLoaded;
  // Stage 22: the plan's dish for this meal today, not cooked yet.
  const weekPlan = usePlan(appTime.date);
  const planSlot = slotForMeal(slotName(appTime.minutes));
  const plannedNow = planSlot ? weekPlan.find((d) => d.date === appTime.date && d.slot === planSlot && !d.cooked) ?? null : null;
  // Dinner is handled: from 2pm, tonight's dinner, or the question while nothing is decided, cooked or logged.
  const dinnerShows = useDinnerShows(profile);
  const { record: dinnerRecord, loaded: dinnerLoaded } = useDinner();
  const planLoaded = usePlanLoaded();
  const dinnerTime = dinnerShows && dinnerLoaded && planLoaded && appTime.minutes >= DINNER_FROM && appTime.minutes < DINNER_UNTIL;
  const dinnerDish = dinnerTime ? dishOn(weekPlan, appTime.date, 'dinner') : null;
  const tonight = plannedNow ?? (dinnerDish && !dinnerDish.cooked ? dinnerDish : null);
  const noticed = learning.on ? (insightsFor(learning.taste).find((i) => isNew(i, learning.unseen)) ?? null) : null;
  // Stage 19: yesterday's recap in the morning; today's live score once a meal is in.
  const dayCard = (() => {
    if (!state || !profile) return null;
    const yesterdayDay = scoreOn(addDays(appTime.date, -1), profile, merged, state, timeZone);
    const todayDay = scoreOn(appTime.date, profile, merged, state, timeZone);
    if (appTime.minutes < YESTERDAY_UNTIL_MINUTES && yesterdayDay.mealCount > 0 && todayDay.mealCount === 0) return { day: yesterdayDay, yesterday: true };
    return todayDay.mealCount > 0 ? { day: todayDay, yesterday: false } : null;
  })();
  const hasData = data.server !== null;
  // Rewards: the day's one small thing and the gift it opens (only from loaded data, and not before the first week brings it).
  const gift = useGift({ profile, merged, state, now: appTime, timeZone, on: hasData && giftsOpen });

  // Stage 43: the week's plant garden and today's fiber. Reaching 10, 20 or 30
  // plants celebrates once (from loaded data; the first look is the baseline).
  const garden =
    state && profile
      ? gardenNow({
          meals: [...merged.meals.values()],
          timeZone,
          today: appTime.date,
          maintainCalories: state.targets.maintainCalories,
          pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
        })
      : null;
  // Stage 44: the feel check and the lab's progress (kept on the phone).
  const proteinTargetG = state?.targets.proteinG ?? 0;
  const fiberTarget = garden?.fiberTarget ?? 0;
  const feel = useMemo(
    () =>
      proteinTargetG > 0 && fiberTarget > 0
        ? feelNow({
            checks: feelData.checks,
            runs: feelData.runs,
            meals: [...merged.meals.values()],
            workouts: [...merged.workouts.values()],
            checkins,
            nights: nightsOf(feelGood.days),
            timeZone,
            today: appTime.date,
            proteinTargetG,
            fiberTargetG: fiberTarget,
          })
        : null,
    [feelData, feelGood.days, merged, checkins, timeZone, appTime.date, proteinTargetG, fiberTarget],
  );
  const gardenKey = garden && hasData ? `${garden.garden.weekStart}:${garden.garden.stage}` : '';
  const recordGarden = useEffectEvent(() => {
    if (garden && hasData) noteGarden(garden.garden);
  });
  useEffect(() => {
    recordGarden();
  }, [gardenKey]);
  // Stage 46: the GLP-1 companion's shield (only when it's on and set up; kept on the phone).
  const glp1 = useGlp1Now({
    profile: profile ?? { weightKg: 0, pregnantOrBreastfeeding: false, unitPreference: 'metric' },
    meals: [...merged.meals.values()],
    workouts: [...merged.workouts.values()],
    timeZone,
    today: appTime.date,
    proteinTargetG,
    maintainCalories: state?.targets.maintainCalories ?? 0,
  });
  // Stage 47: cycle-aware mode's phase ring (only when it's on, never while pregnant or breastfeeding; kept on the phone).
  const cycle = useCycle();
  // Better help 2: her days with hot flashes (only for someone who chose that help; kept on the phone).
  const changes = useChanges();
  // Better help 3: where she is with a pregnancy or a new baby (kept on the phone). A new day can start a new stage.
  const babyData = useBaby();
  const move = useMove();
  const herMeals = useHerMeals();
  useEffect(() => {
    if (babyData.loaded) applyStage(appTime.date);
  }, [babyData.loaded, appTime.date]);
  // Stage 48: a recovery day after a short or rough night or a hard workout, and the muscle streak (kept on the phone).
  const glp1On = glp1.glp1.on && glp1.glp1.form !== null;
  const recovery = useRecoveryNow({
    profile,
    meals: [...merged.meals.values()],
    workouts: [...merged.workouts.values()],
    days: merged.days,
    timeZone,
    today: appTime.date,
    proteinTargetG,
    checkin: todayCheckin,
    healthSleep: health.sleep,
    glp1On,
  });

  if (!profile || !state || !habit) return <Redirect href="/" />;

  const floor = safeFloorKcal(profile.sex);
  const dayOf = (date: string) => habit.days.find((d) => d.date === date);
  const nudge =
    state.nudge ?? (shownNudge && isUnderfueled(dayOf(shownNudge.day), floor) ? shownNudge : null);
  const todayMeals = mealsOnDay([...merged.meals.values()], appTime.date, timeZone);
  const hadDinner = todayMeals.some((m) => slotName(toAppDay(m.loggedAt, timeZone).minutes) === 'dinner');
  const burnShare = profile.burnShare ?? DEFAULT_BURN_SHARE;
  const todayWorkouts = [...merged.workouts.values()]
    .filter((w) => w.date === appTime.date)
    .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  const editing = editingId ? merged.meals.get(editingId) ?? null : null;

  // How they eat, with what they told the coach to leave out (the coach picks the same way).
  const recipePrefs = coachPrefs(profile, learning.on ? learning.taste.proteins.map((p) => p.key) : [], memoryPicks(coachMemory), feelGood.topics, herMeals.notNow);

  // Better help 1: where they are in their cycle, for the check-in, the foods and the cycle card alike.
  const month = followedCycle(cycle, appTime.date, profile.pregnantOrBreastfeeding);
  const change = followsChange(feelGood.topics, profile) && changes.loaded ? changeNow({ days: changes.days, meals: [...merged.meals.values()], timeZone, today: appTime.date }) : null;
  const babyAt = followedBaby(babyData.plan, feelGood.topics, profile, appTime.date);
  const baby = { now: babyAt, days: babyData.days };
  // Her stage: her plates come first among the dishes, so the card waits for what they're made from.
  const platesReady = !inHerStage(profile, feelGood.topics) || (move.loaded && herMeals.loaded && cycle.loaded && changes.loaded && babyData.loaded && dinnerLoaded && planLoaded);
  const foods =
    feelGoodShows && feelGood.loaded && platesReady
      ? foodsNow({
          days: feelGood.days,
          topics: feelGood.topics,
          meals: [...merged.meals.values()],
          timeZone,
          today: appTime.date,
          minutes: appTime.minutes,
          prefs: recipePrefs,
          maintainCalories: state.targets.maintainCalories,
          pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
          month: monthDay(cycle, month, appTime.date),
          change,
          baby: babyAt ? babyNeeds(babySaid(babyData.days, appTime.date)) : [],
          her: herSetup({
            profile,
            topics: feelGood.topics,
            babyPlan: babyData.plan,
            babyDays: babyData.days,
            feels: feelGood.days,
            changeDays: changes.days,
            starts: cycle.starts,
            workouts: [...merged.workouts.values()],
            move,
            today: appTime.date,
            proteinG: state.targets.proteinG,
            plan: weekPlan,
            dinner: dinnerRecord,
            data: herMeals,
          }),
        })
      : null;

  // "Test this for 7 days", while one is going (kept on the phone).
  const weekTest = weekTests.loaded ? currentTest(weekTests.tests) : null;
  const testing =
    weekTest && foods
      ? testNow(weekTest, { today: appTime.date, feels: feelGood.days, days: feel?.days ?? [], breaths: new Set(kind.days.filter((d) => d.breath).map((d) => d.date)), cycle: null })
      : null;

  async function onWhatFits() {
    track('what_fits_opened');
    setWhatFits({ kind: 'loading' });
    const response = await requestWhatFits({
      kcal: state!.today.calories,
      proteinG: state!.today.proteinG,
      workoutBonusKcal: state!.workoutBonus,
    });
    if (response.status === 'ok' && !(recipePrefs.expecting && riskyDish(response.suggestion))) {
      setWhatFits({ kind: 'result', suggestion: response.suggestion, atMax: response.atMax });
      return;
    }
    // Claude couldn't answer: one of the app's own recipes does.
    const own = fitFromHouse(slotName(appTime.minutes), state!, recipePrefs);
    if (own.suggestion) setWhatFits({ kind: 'result', suggestion: own.suggestion, atMax: own.atMax, house: { limit: response.status === 'limit' ? response.scope : null } });
    else if (response.status === 'limit') setWhatFits({ kind: 'limit', scope: response.scope });
    else setWhatFits({ kind: 'fallback' });
  }

  // The meal this phone just reacted to, for the floating "+cal / +protein" chips,
  // with every meal logged in the same tap (Talk to log) counted in.
  const reacted = reactedMealId ? merged.meals.get(reactedMealId) : undefined;
  const reactedGroup = reacted
    ? lastLog?.mealId === reacted.id && lastLog.together
      ? lastLog.together.flatMap((id) => merged.meals.get(id) ?? [])
      : [reacted]
    : [];
  const reactedWorkout = reactedMealId ? merged.workouts.get(reactedMealId) : undefined;
  const workoutAdded = reactedWorkout ? workoutBonusKcal(reactedWorkout.burnLogged, burnShare) : 0;
  // Stage 29: what leads on Home. "Protein only" shows no calorie numbers here.
  // Stage 45: numbers off (or a few light days in a row) hides calories too,
  // and then protein leads even in the classic view.
  const numbersOff = calm.numbersOff;
  const showCalories = profile.calorieView !== 'protein_only' && !numbersOff && state.care === null;
  const proteinLead = profile.calorieView !== 'classic' || !showCalories;
  const careCard = state.care && !(calm.quietUntil && calm.quietUntil >= appTime.date) ? state.care : null;
  const mealsToday = todayMeals.length;
  const plantsToday = feel?.days.find((d) => d.date === appTime.date)?.plants ?? 0;
  const fullnessMeal = numbersOff
    ? fullnessDue(
        todayMeals.map((m) => ({ id: m.id, name: m.foodName, ...toAppDay(m.loggedAt, timeZone) })),
        appTime.date,
        appTime.minutes,
      )
    : null;
  const newPlants = garden ? newPlantCount(reactedGroup.map((m) => m.id), garden.garden) : 0;
  const delta: Delta | null = reacted
    ? {
        key: `${reacted.id}-${ripple}`,
        calories: showCalories ? copy.home.deltaCalories(reactedGroup.reduce((sum, m) => sum + mealCalories(m), 0)) : undefined,
        protein: numbersOff ? undefined : copy.home.deltaProtein(reactedGroup.reduce((sum, m) => sum + mealProtein(m), 0)),
        xp: xpGain && nowMs - xpGain.at < XP_CHIP_MS ? copy.levels.xpGain(xpGain.amount) : undefined,
        plants: newPlants > 0 ? copy.garden.newPlants(newPlants) : undefined,
      }
    : reactedWorkout && workoutAdded > 0 && showCalories
      ? { key: `${reactedWorkout.id}-${ripple}`, calories: copy.workouts.delta(workoutAdded) }
      : null;
  const look = themes[profile.theme] ?? themes.lime;
  const orbEnergy = numbersOff ? calmFill(mealsToday, STEADY_MEALS) : state.orb.fill;
  const orbProtein = numbersOff ? calmFill(plantsToday, PLANTS_A_DAY) : state.proteinRingFill;
  const heroCenter = numbersOff ? (
    <CalmCenter meals={mealsToday} plants={plantsToday} />
  ) : proteinLead ? (
    <ProteinCenter grams={state.today.proteinG} targetG={state.targets.proteinG} hit={state.protein.kind === 'hit'} />
  ) : (
    <OrbLabel calorie={state.calorie} />
  );
  const orbs = weekOrbs(merged.days, appTime.date, state.targets.proteinG);
  const proteinByDate = new Map(merged.days.map((d) => [d.date, Math.round(d.proteinG)]));
  const [, monthNumber, dayNumber] = appTime.date.split('-').map(Number);
  const dateLine = copy.home.dateLine(copy.weekdays[isoWeekday(appTime.date) - 1], copy.monthsLong[monthNumber - 1], dayNumber);
  const streakLit = state.streak.current > 0;

  /** Cook this opens Chef mode; "I made it" logs one serving (Stage 15). */
  const cookThis = cookRecipe;
  const muscle = recovery?.muscle && !(recovery.muscle.mode === 'invite' && profile.pregnantOrBreastfeeding) ? recovery.muscle : null;

  // Women part 6: from the second day on, so the first is just the first meal.
  const helpAsked = firstWeek.day !== 1 && cycle.loaded && askAboutHelp(feelGood, cycle.on);
  // Better help 3: her week, or the question that starts it once she's chosen this help. The food check is there as soon as her plan says so.
  const asksForBaby = feelGood.topics.includes('baby');
  const noStage = babyData.plan === null && pregnancyQuestionApplies(profile.sex) && (asksForBaby || profile.pregnantOrBreastfeeding);
  // Her stage: today's moves and plates, and the gentle week around them.
  const hers = foods?.hers ?? null;
  const moves = hers?.week[0]?.onToday ? hers.week[0] : null;
  const babyRow = babyAt || noStage ? <BabyCard now={babyAt} ask={asksForBaby} meals={hers?.group === 'change' ? null : hers} moves={moves?.group === 'change' ? null : moves} /> : null;
  const plusDrop = homeDropStep(plus, appTime.date);
  // Stage 25: the Now feed. The three cards for right now; the rest in "More for today".
  // Before the very first meal there's nothing to score, count or grow yet: those cards come with it. Known for sure only
  // once this account's history has been read (or setup was just finished here). A new account's score waits a few days
  // more, until it's fair: it looks at the last seven.
  const neverLogged = merged.days.length === 0 && merged.meals.size === 0 && (data.server !== null || firstWeek.card);
  const gardenStrip =
    garden && !neverLogged ? <GardenStrip fiberToday={garden.fiberToday} fiberTarget={garden.fiberTarget} plants={garden.garden.count} numbersOff={numbersOff} /> : null;
  // The day the tour or the gift points at dinner, that card asks, so dinner isn't asked twice.
  const askedAbove = tipNow(firstWeek, dinnerShows) === 'dinner' || (gift.view?.state === 'todo' && gift.view.step.thing === 'dinner');
  const cards: Partial<Record<FeedKey, ReactNode>> = {
    wrapped: weekWrapped ? <WrappedHomeCard wrapped={weekWrapped} /> : null,
    plus: plusDrop !== null ? <PriceDropCard view={plus} step={plusDrop} today={appTime.date} /> : null,
    crew: <CrewHomeCard snapshot={crew.snapshot} today={appTime.date} />,
    score: neverLogged || daysToScore(newHere, merged.days) > 0 ? null : (
        <ScorePeek
          score={appScore(
            {
              profile,
              today: appTime.date,
              days: merged.days,
              meals: [...merged.meals.values()],
              workouts: [...merged.workouts.values()],
              timeZone,
              focus: profile.focus,
            },
            foods ? { foods, prefs: recipePrefs, feels: feelGood.days, kind: kind.days, mornings: checkins, expecting: isExpecting(profile, feelGood.topics) } : null,
          )}
          name={profile.displayName}
          onOpen={() => router.navigate('/health')}
        />
    ),
    power: (
        <PowerRow
          flips={state.swapCount}
          powerUpsThisWeek={[...merged.workouts.values()].filter((w) => w.date >= weekStart(appTime.date) && w.date <= appTime.date).length}
          powerUpXp={copy.power.xp}
        />
    ),
    checkin: dayMission ? (
          <View style={styles.feedGroup}>
            <MissionCard
              date={appTime.date}
              mission={dayMission.mission}
              items={dayMission.items}
              moveMinutes={dayMission.moveMinutes}
              proteinG={dayMission.proteinG}
              stepsToday={stepsToday}
            />
            <HealthConnectCard date={appTime.date} />
          </View>
        ) : askSleep && !feelGoodShows ? (
          // The feel-good check-in asks about the night itself.
          <CheckinPromptCard />
        ) : null,
    tonight: tonight ? (
      <TonightCard dish={tonight} today={appTime.date} dinner={dinnerShows && tonight.slot === 'dinner' ? dinnerRecord : null} />
    ) : dinnerTime && !askedAbove && !dinnerDish && !tonightOf(dinnerRecord, appTime.date).off && !hadDinner ? (
      <DinnerAskCard ask={dinnerAsk({ record: dinnerRecord, prefs: recipePrefs, now: foods, mild: change?.mildToday ?? false, plan: weekPlan, today: appTime.date })} record={dinnerRecord} />
    ) : null,
    // The people with "What should I eat?" find it, the week and the ideas there.
    cook: dinnerShows ? null : (
      <View style={styles.feedGroup}>
        <CookCard
          mealNow={slotName(appTime.minutes)}
          today={appTime.date}
          cookedLately={[...merged.meals.values()].filter((m) => m.source === 'idea').length}
          prefs={recipePrefs}
          onOpen={cookThis}
          showCalories={showCalories}
        />
        {weekPlan.length === 0 ? <PlanLink /> : null}
      </View>
    ),
    noticed: noticed && !numbersOff ? <NoticedCard insight={noticed} /> : null,
    glp1: glp1.glp1.on && glp1.glp1.form !== null ? <Glp1Card today={appTime.date} now={glp1.now} numbersOff={numbersOff} /> : null,
    cycle:
      cycle.on && !profile.pregnantOrBreastfeeding ? (
        <CycleCard today={appTime.date} cycle={cycle} now={month} prefs={recipePrefs} askedAbove={foods !== null} changing={change !== null} />
      ) : null,
    change: foods && change && change.hotDays > 0 ? <ChangeCard today={appTime.date} change={change} /> : null,
    baby: foods && babyData.loaded ? babyRow : null,
    moves:
      foods && (moves?.group === 'change' || hers?.group === 'change') ? (
        <LinkGroup testID="home-hers">
          {hers?.group === 'change' ? <MealsRow testID="home-meals" hers={hers} /> : null}
          {moves?.group === 'change' ? <MovesRow testID="home-moves" moves={moves} /> : null}
          {hers && moves?.group === 'change' ? <WeekStrip testID="home-week-strip" week={hers.week} /> : null}
        </LinkGroup>
      ) : null,
    recovery: recovery?.recovery ? (
      <RecoveryCard
        today={appTime.date}
        now={{ ...recovery, recovery: recovery.recovery }}
        dishes={steadyDishes(slotName(appTime.minutes), recipePrefs, 2)}
        numbersOff={numbersOff}
        onCook={cookThis}
      />
    ) : null,
    help: foods && helpAsked ? <HelpAskCard options={helpTopicsFor(profile)} /> : null,
    kind: foods && kind.loaded ? <KindCard today={appTime.date} minutes={appTime.minutes} day={foods.day} data={kind} /> : null,
    muscle: muscle ? <MuscleCard today={appTime.date} muscle={muscle} numbersOff={numbersOff} glp1On={glp1On} /> : null,
    fullness: fullnessMeal ? <FullnessCard meal={fullnessMeal} entry={calm.fullness.find((e) => e.mealId === fullnessMeal.id) ?? null} /> : null,
    day: dayCard ? <DayScoreCard day={dayCard.day} yesterday={dayCard.yesterday} /> : null,
    gift: gift.view ? <GiftCard now={gift} numbersOff={numbersOff} home /> : null,
    // With the feel-good check-in on, that card asks instead, above the meals.
    feel: !feelGoodShows && feel ? (
      <FeelCard
        today={appTime.date}
        slot={feelSlot(appTime.minutes)}
        checks={feelData.checks}
        lab={feel.lab}
        labName={feel.lab ? copy.feel.experiments[feel.lab.run.key].name : null}
      />
    ) : null,
    garden: garden && !neverLogged ? <GardenCard garden={garden.garden} next={easyAddsFor(garden.garden, plantsAvoided(profile.avoid, isExpecting(profile, feelGood.topics)), dayIndex(appTime.date), 1)[0] ?? null} /> : null,
    // On someone's very first day it would only be two zeros.
    stats: neverLogged && newHere ? null : (
        <View style={styles.row}>
          <StatTile
            testID="streak"
            onPress={() => router.push({ pathname: '/freezes', params: { from: 'home' } })}
            hint={copy.freezes.openHint}
            raised={streakLit}
            label={`${state.streak.freezeUsedYesterday ? `${copy.streak.days(state.streak.current)}. ${copy.streak.freezeUsed}` : copy.streak.days(state.streak.current)}. ${copy.freezes.crystalsLabel(state.streak.freezes, FREEZE_MAX)}`}
            icon={<FlameIcon lit={streakLit} tier={flameTier(state.streak.current)} />}
          >
            <AppText variant="title" weight="bold" tone={streakLit ? 'default' : 'muted'}>
              {String(state.streak.current)}
            </AppText>
            <AppText variant="caption" weight="semibold" tone="secondary">
              {state.streak.freezeUsedYesterday
                ? copy.streak.freezeUsed
                : state.streak.status === 'ended'
                  ? copy.streak.restart
                  : state.streak.status === 'none'
                    ? copy.streak.firstLight
                    : copy.streak.unit}
            </AppText>
            <View style={styles.freezeRow}>
              <FreezeCrystals
                held={state.streak.freezes}
                max={FREEZE_MAX}
                toward={towardNext(state.streak, FREEZE_EVERY)}
                every={FREEZE_EVERY}
                accessibilityLabel={copy.freezes.crystalsLabel(state.streak.freezes, FREEZE_MAX)}
              />
            </View>
          </StatTile>
          <StatTile
            testID="swap-counter"
            onPress={() => router.push('/progress')}
            hint={copy.progress.open}
            label={copy.swaps.counter(state.swapCount)}
            icon={<Icon name="swap-horizontal" tint={color.swap} big />}
          >
            <RollingNumber value={state.swapCount} durationMs={duration.swapCounterTick} variant="title" weight="bold" />
            <AppText variant="caption" weight="semibold" tone="secondary">
              {copy.swaps.label(state.swapCount)}
            </AppText>
          </StatTile>
        </View>
    ),
  };
  // Stage 54: during the first week, a game that hasn't arrived stays off Home (a crew someone already joined stays).
  const waiting = (k: FeedKey) => {
    const unlock = CARD_UNLOCK[k];
    return unlock !== undefined && !firstWeek.open.has(unlock) && !(k === 'crew' && crew.inCrew);
  };
  const shown: Partial<Record<FeedKey, ReactNode>> = {
    ...Object.fromEntries((Object.keys(cards) as FeedKey[]).map((k) => [k, waiting(k) ? null : cards[k]])),
    comeback: comebackOn ? <ComebackCard view={comeback} today={appDate} name={profile.displayName} onLog={() => quickAddStore.set(true)} /> : null,
  };
  const present = new Set((Object.keys(shown) as FeedKey[]).filter((k) => shown[k]));
  /** A game that arrived today, or was opened before its day. */
  const justHere = (key: UnlockKey) => firstWeek.day !== null && firstWeek.day <= unlockDay(key) && firstWeek.open.has(key);
  const order = feedOrder({ appMinutes: appTime.minutes, present, newInsight: noticed !== null, gift: gift.view?.state ?? null, arrived: justHere('quests') && gift.view?.state !== 'opened' ? 'gift' : null, labReady: !!feel?.lab?.finished, hardDay: hardDay(foods?.day ?? null), periodSoon: month !== null && periodSoon(month), dinnerTime });
  const unlockShowing = !moment && !shownDay && (earlyKey !== null || ((firstWeek.fresh.length > 0 || firstWeek.graduate) && unlockGate === open.openId));
  const welcomeShowing = welcomeWaiting && !moment && !shownDay && unlockGate === open.openId;
  const savedShowing = savedWaiting && !moment && !shownDay && unlockGate === open.openId;
  const finishShowing = comebackOn && comebackRecord !== null && finishDue(comeback, comebackRecord);
  const closeUnlock = () => {
    if (earlyKey) setEarlyKey(null);
    else celebrateFirstWeek(appDate);
  };
  const feed = {
    now: order.now.map((key) => ({ key, node: shown[key] })),
    more: order.more.map((key) => ({ key, node: shown[key] })),
  };

  return (
    <View style={styles.root}>
      <Screen
        tab
        flower={false}
        refreshing={refreshing}
        onRefresh={() => {
          playHaptic('select');
          setRefreshing(true);
          void outboxReady()
            .then(() => getOutbox()?.flush())
            .then(() => refreshHome())
            .finally(() => setRefreshing(false));
        }}
      >
        <View style={styles.header}>
          <View style={styles.flex}>
            <AppText variant="small" weight="semibold" tone="secondary">
              {dateLine}
            </AppText>
            <AppText variant="title" weight="bold" accessibilityRole="header" testID="home-title">
              {profile.displayName ? copy.home.greeting(partOfDay(appTime.minutes), profile.displayName) : copy.home.today}
            </AppText>
            {/* A welcome for the first week. The same sentence every day after that would be wallpaper. */}
            {profile.focus && newHere ? (
              <AppText variant="small" tone="secondary" testID="focus-line">
                {copy.home.focusLine[profile.focus]}
              </AppText>
            ) : null}
          </View>
          <View style={styles.headerButtons}>
            <CoachButton notes={notesDue(coachMemory, appTime.date, appTime.minutes, merged.days) !== null} />
            <LevelBadge progress={levelFor(xp)} gift={gift.view?.state === 'ready'} onPress={() => router.push('/rewards')} />
          </View>
        </View>

        {!profile.displayName && !profile.focus && nudgeDismissed === false ? (
          <Card testID="make-it-yours">
            <AppText variant="bodyLarge" weight="semibold">
              {copy.home.nudgeTitle}
            </AppText>
            <AppText tone="secondary">{copy.home.nudgeBody}</AppText>
            <View style={styles.nudgeRow}>
              <TextLink inline testID="make-it-yours-open" label={copy.home.nudgeCta} onPress={() => router.push('/settings/personal')} />
              <TextLink inline tone="muted" testID="make-it-yours-dismiss" label={copy.home.nudgeDismiss} onPress={() => void dismissNudge()} />
            </View>
          </Card>
        ) : null}

        <WeekOrbs
          orbs={orbs}
          proteinByDate={proteinByDate}
          giftDays={openedDays(gift.record)}
          onOpen={(date) => {
            daySheet.open(date);
            track('day_orb_opened', { today: date === appTime.date });
          }}
        />

        <View style={styles.hero}>
          <BesideRings diameter={hero} />
          <View
            accessible
            accessibilityLabel={
              numbersOff
                ? copy.calm.calmLabel(mealsToday, plantsToday)
                : proteinLead
                  ? [proteinLine(state.protein), showCalories ? calorieLine(state.calorie) : null].filter(Boolean).join('. ')
                  : calorieLine(state.calorie)
            }
            testID="calorie-status"
          >
            <Pulse beat={ripple}>
              {profile.homeStyle === 'orb' ? (
                <LiquidOrb testID="home-orb" diameter={hero} energy={orbEnergy} protein={orbProtein} theme={look} paused={!focused}>
                  {heroCenter}
                </LiquidOrb>
              ) : (
                <EnergyRings testID="home-rings" diameter={hero} energy={orbEnergy} protein={orbProtein} theme={look} lead={proteinLead ? 'protein' : 'energy'}>
                  {heroCenter}
                </EnergyRings>
              )}
            </Pulse>
            <FloatingDelta delta={delta} />
          </View>
          {state.calorie.kind === 'over' && !proteinLead ? (
            <AppText tone="secondary" align="center">
              {copy.calories.overAfter}
            </AppText>
          ) : null}
          {numbersOff ? (
            <View style={styles.legend} testID="calm-legend">
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: look.energy[1] }]} />
                <AppText variant="small" weight="semibold" tone="secondary">
                  {copy.calm.legendMeals}
                </AppText>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: color.protein }]} />
                <AppText variant="small" weight="semibold" tone="secondary">
                  {copy.calm.legendPlants}
                </AppText>
              </View>
            </View>
          ) : (
            <View style={[styles.legend, proteinLead ? styles.legendFlip : null]}>
              <View style={styles.legendItem} testID="energy-legend">
                <View style={[styles.dot, { backgroundColor: look.energy[1] }]} />
                <AppText variant="small" weight="semibold" tone="secondary">
                  {proteinLead && showCalories ? copy.protein.energySmall(calorieLine(state.calorie)) : copy.home.energyLegend}
                </AppText>
              </View>
              <View style={styles.legendItem} accessible accessibilityLabel={proteinLine(state.protein)} testID="protein-status">
                <View style={[styles.dot, { backgroundColor: color.protein }]} />
                {proteinLead ? (
                  <AppText variant="small" weight="semibold" tone="secondary">
                    {copy.home.proteinLegend}
                  </AppText>
                ) : (
                  <>
                    <RollingNumber value={Math.round(state.today.proteinG)} format={(n) => `${n}g`} variant="small" weight="semibold" tone="protein" />
                    <AppText variant="small" weight="semibold" tone="secondary">
                      {copy.protein.ringOf(state.targets.proteinG)}
                    </AppText>
                  </>
                )}
              </View>
            </View>
          )}
          {state.workoutBonus > 0 && showCalories ? (
            <View style={styles.bonus} testID="workout-bonus">
              <Icon name="flame" tint={color.workout} />
              <AppText variant="small" weight="semibold" tone="energy">
                {copy.workouts.fromWorkouts(state.workoutBonus)}
              </AppText>
            </View>
          ) : null}
          <AppText variant="title" weight="bold" tone="protein" align="center" testID="protein-line">
            {numbersOff ? copy.calm.calmLine(mealsToday) : proteinLine(state.protein)}
          </AppText>
          {short ? null : gardenStrip}
        </View>

        <View style={styles.next}>
          {dinnerShows ? null : (
            <WhatFitsCard
              state={whatFits}
              onRetry={onWhatFits}
              onClose={() => setWhatFits({ kind: 'idle' })}
              showCalories={showCalories}
              onLog={(s) => {
                logMeal({
                  foodName: s.name,
                  portion: s.portion,
                  servings: 1,
                  caloriesPerServing: s.calories,
                  proteinGPerServing: s.protein_g,
                  isEstimate: true,
                  source: 'what_fits',
                  ingredients: s.ingredients,
                });
                setWhatFits({ kind: 'idle' });
              }}
            />
          )}
          {/* The very first time, the one thing to do is log a meal. What to eat waits right under it. */}
          {neverLogged && whatFits.kind === 'idle' ? (
            <>
              <PrimaryButton testID="first-meal" label={copy.home.firstMeal} onPress={() => router.push('/log')} leading={<Icon name="camera" tint={color.onPrimary} />} />
              <TextLink testID={dinnerShows ? 'eat-button' : 'what-fits-button'} label={copy.home.firstMealIdeas} onPress={dinnerShows ? openEat : onWhatFits} />
            </>
          ) : dinnerShows ? (
            <PrimaryButton testID="eat-button" label={copy.eat.title} onPress={openEat} leading={<Icon name="sparkles" tint={color.onPrimary} />} />
          ) : (
            <PrimaryButton
              testID="what-fits-button"
              label={copy.whatFits.button}
              busy={whatFits.kind === 'loading'}
              busyLabel={copy.whatFits.finding}
              onPress={onWhatFits}
              leading={<Icon name="sparkles" tint={color.onPrimary} />}
            />
          )}
          {short ? gardenStrip : null}
        </View>

        {/* Women part 1: how today feels, answered with food for it. */}
        {foods ? (
          <FeelGoodCard
            today={appTime.date}
            slot={feelSlot(appTime.minutes)}
            day={foods.day}
            needs={foods.needs}
            picks={foods.snack ? [...foods.picks.slice(0, 2), foods.snack] : foods.picks}
            sleep={todayCheckin?.quality ?? null}
            body={bodyToday(cycle, month, change, baby, appTime.date)}
            canPlanDay={askSleep}
            test={testing}
            lab={feel?.lab ?? null}
            labName={feel?.lab ? copy.feel.experiments[feel.lab.run.key].name : null}
          />
        ) : null}

        {/* Stage 54: the first week's tour, where it's seen without scrolling past the day's meals. */}
        {firstWeek.card ? (
          <FirstWeekCard view={firstWeek} eat={dinnerShows} ate={!neverLogged} onOpenEarly={() => setEarlyKey(openNextEarly(appDate))} onHide={() => skipToEverything(appDate)} />
        ) : null}

        {coach ? <CoachLine pick={coach.pick} /> : null}

        {careCard ? <CareCard care={careCard} today={appTime.date} numbersOff={numbersOff} /> : null}

        {/* What you ate comes before what the app suggests. */}
        <View style={styles.meals}>
          <AppText variant="bodyLarge" weight="semibold">
            {copy.home.mealsTitle}
          </AppText>
          {todayMeals.length === 0 ? (
            <AppText tone="secondary">{neverLogged ? copy.home.firstMealLine : copy.home.noMealsYet}</AppText>
          ) : (
            todayMeals.map((meal) => (
              <MealRow
                key={meal.id}
                meal={meal}
                status={outbox?.mealStatus(meal.id, nowMs) ?? 'saved'}
                onEdit={() => setEditingId(meal.id)}
                onDelete={() => deleteMeal(meal.id)}
                onRetry={() => void getOutbox()?.retry()}
                showCalories={showCalories}
              />
            ))
          )}
        </View>

        <NowFeed part={dayPart(appTime.minutes)} now={feed.now} more={feed.more} />

        {showPaceCard && !numbersOff ? (
          <PaceCard
            onDismiss={() => {
              track('pace_card_dismissed');
              void savePreferences({ paceCardDismissed: true });
            }}
          />
        ) : null}
        {nudge && !careCard ? <NudgeCard nudge={nudge} /> : null}

        <View style={styles.meals}>
          <View style={styles.sectionHeader}>
            <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
              {copy.workouts.title}
            </AppText>
            <Pressable
              testID="add-workout"
              accessibilityRole="button"
              accessibilityLabel={copy.workouts.addLabel}
              hitSlop={size.hitSlop}
              onPress={() => router.push('/workout')}
              style={({ pressed }) => [styles.addChip, pressed ? styles.addChipPressed : null]}
            >
              <Icon name="add" tint={color.text} small />
              <AppText variant="small" weight="semibold">
                {copy.workouts.add}
              </AppText>
            </Pressable>
          </View>
          {todayWorkouts.length === 0 ? (
            <AppText tone="secondary">{burnShare > 0 ? copy.workouts.emptyShare : copy.workouts.emptyOff}</AppText>
          ) : (
            todayWorkouts.map((w) => (
              <WorkoutRow key={w.id} workout={w} added={workoutBonusKcal(w.burnLogged, burnShare)} onDelete={() => deleteWorkout(w.id)} showCalories={showCalories} />
            ))
          )}
        </View>
      </Screen>

      {/* One celebration card at a time, never over a moment or a day sheet (it waits for them to close). */}
      {/* Stage 54: something new opening comes first; the cards wait for it. Stage 55: the welcome back never meets it (no comeback in the first week). */}
      {welcomeShowing ? (
        <RelightMoment
          name={profile.displayName}
          level={level}
          bestStreak={state?.streak.best ?? 0}
          badges={badges.filter((b) => b.tier > 0).length}
          dayOneDone={comeback.state === 'run'}
          onLog={() => {
            welcomed(comeback);
            quickAddStore.set(true);
          }}
          onClose={() => welcomed(comeback)}
        />
      ) : savedShowing && savedDay && state ? (
        <FreezeSavedMoment
          key={`saved-${savedDay}`}
          name={profile.displayName}
          streak={state.streak.current}
          held={state.streak.freezes}
          day={savedDay}
          today={appDate}
          loggedToday={state.streak.loggedToday}
          onLog={() => {
            savedShown(savedDay, state.streak.current, state.streak.freezes);
            quickAddStore.set(true);
          }}
          onOpenFreezes={() => {
            savedShown(savedDay, state.streak.current, state.streak.freezes);
            router.push({ pathname: '/freezes', params: { from: 'saved' } });
          }}
          onClose={() => savedShown(savedDay, state.streak.current, state.streak.freezes)}
        />
      ) : unlockShowing ? (
        <UnlockMoment
          key={earlyKey ?? `day-${firstWeek.day ?? 0}`}
          keys={earlyKey ? [earlyKey] : firstWeek.fresh}
          day={firstWeek.day ?? FIRST_WEEK_DAYS}
          early={earlyKey !== null}
          graduate={earlyKey === null && firstWeek.graduate}
          daysLogged={daysLogged}
          today={appDate}
          name={profile.displayName}
          onTry={(key) => {
            closeUnlock();
            openGuide(key);
          }}
          onClose={closeUnlock}
        />
      ) : !moment && !shownDay && finishShowing ? (
        <CelebrationToast
          key={`comeback-${comeback.state === 'run' ? comeback.key : ''}`}
          testID="comeback-done"
          icon="arrow-redo"
          tint={color.comeback}
          title={withName(copy.comeback.toastTitle, profile.displayName)}
          body={copy.comeback.toastBody(COMEBACK_XP)}
          onDone={() => celebrated(comeback)}
        />
      ) : !moment && !shownDay && earnedToast && state ? (
        <CelebrationToast
          key={`freeze-${appDate}`}
          testID="freeze-earned"
          icon="snow"
          sound="badge"
          tint={color.freeze}
          title={withName(copy.freezes.earnedTitle, profile.displayName)}
          body={copy.freezes.earnedBody(state.streak.current, state.streak.freezes, FREEZE_MAX)}
          onDone={() => earnedShown(appDate, state.streak.freezes)}
        />
      ) : !moment && !shownDay && levelUp !== null ? (
        <CelebrationToast
          key={`level-${levelUp}`}
          testID="level-up"
          icon="trophy"
          title={withName(copy.levels.levelUpTitle(levelUp), profile.displayName)}
          body={unlockedAt(levelUp) ? copy.badges.unlocked(copy.settings.lookThemes[wornLook()][unlockedAt(levelUp)!]) : copy.levels.levelUpBody(levelName(levelUp))}
          onDone={() => levelUpStore.set(null)}
        />
      ) : !moment && !shownDay && badgeQueue.length > 0 ? (
        <CelebrationToast
          key={`badge-${badgeQueue[0].key}-${badgeQueue[0].tier}`}
          testID="badge-earned"
          icon="medal"
          sound="badge"
          tint={gradient.badgeTiers[badgeQueue[0].tier - 1]}
          title={copy.badges.newTitle(copy.badges.tiers[badgeQueue[0].tier - 1], copy.badges.names[badgeQueue[0].key])}
          body={copy.badges.newBody}
          onDone={shiftBadgeQueue}
        />
      ) : !moment && !shownDay && giftReady ? (
        <CelebrationToast
          key={`gift-${giftReady.date}`}
          testID="gift-ready-toast"
          icon="gift"
          sound="quests"
          title={copy.rewards.gift.readyTitle}
          body={copy.rewards.gift.readyLine}
          onPress={() => openNext(gift.set)}
          onDone={() => giftReadyStore.set(null)}
        />
      ) : !moment && !shownDay && gardenStage ? (
        <CelebrationToast
          key={`garden-${gardenStage.weekStart}-${gardenStage.stage}`}
          testID="garden-stage-toast"
          icon="flower"
          sound="badge"
          tint={color.plantVeg}
          title={withName(copy.garden.stageTitle(gardenStage.stage), profile.displayName)}
          body={copy.garden.stageBody(gardenStage.stage)}
          onDone={() => gardenStageStore.set(null)}
        />
      ) : !moment && !shownDay && newBest ? (
        <CelebrationToast
          key={`best-${newBest.workoutId}`}
          testID="new-best"
          icon="trophy"
          sound="badge"
          title={withName(copy.moves.newBestTitle, profile.displayName)}
          body={[
            ...(newBest.distance ?? []).map((b) => distanceBestLine(b, profile.unitPreference === 'imperial')),
            ...newBest.keys.map((k) => copy.moves.newBest[k](newBest.bests[k])),
          ].join(' ')}
          onDone={() => newBestStore.set(null)}
        />
      ) : !moment && !shownDay && trophyWon !== null ? (
        <CelebrationToast
          key={`trophy-${trophyWon.season}-${trophyWon.trophy}`}
          testID="trophy-won"
          icon="trophy"
          sound="badge"
          title={withName(copy.seasons.trophies[trophyWon.trophy], profile.displayName)}
          body={copy.seasons.trophyBody(copy.seasons.trophies[trophyWon.trophy])}
          onDone={() => trophyStore.set(null)}
        />
      ) : !moment && !shownDay && crewCheers.length > 0 ? (
        <CelebrationToast
          key={`cheer-${crewCheers[0].createdAt}`}
          testID="crew-cheer"
          icon={CHEER_ICON[crewCheers[0].kind]}
          sound="quest"
          title={
            crewCheers.length > 1
              ? copy.crews.toastMany(crewCheers.length)
              : copy.crews.toastTitle(crew.snapshot?.members.find((m) => m.userId === crewCheers[0].fromUser)?.displayName || copy.crews.friend)
          }
          body={copy.crews.toastBody}
          onDone={() => crewCheerStore.set([])}
        />
      ) : null}
      <GiftMomentHost set={gift.set} />
      <DaySheetHost sheet={daySheet} merged={merged} today={appTime.date} timeZone={timeZone} proteinTargetG={state.targets.proteinG} showCalories={showCalories} />
      {editing ? (
        <PortionSheet
          key={editing.id}
          meal={editing}
          onPick={(servings) => editServings(editing.id, servings)}
          onDelete={() => {
            deleteMeal(editing.id);
            setEditingId(null);
          }}
          onClose={() => setEditingId(null)}
        />
      ) : null}
      {moment ? (
        <MomentHost
          moment={moment.moment}
          recap={moment.recap}
          checkin={moment.checkin ?? null}
          onClose={() => momentStore.set(null)}
          onCheckin={(quality) => {
            momentStore.set(null);
            router.push({ pathname: '/checkin', params: { quality: String(quality) } });
          }}
        />
      ) : null}
    </View>
  );
}

/** The look a level unlocks, if any. */
function unlockedAt(level: number): ThemeName | null {
  const entry = Object.entries(THEME_UNLOCK_LEVEL).find(([, at]) => at === level);
  return entry ? (entry[0] as ThemeName) : null;
}

/** The middle of Home when protein leads (Stage 29): the grams, big, in protein colors. */
// Stage 45: with numbers off the orb fills with meals (toward three) and the
// ring with plants (toward five), and the center counts meals.
const calmFill = (n: number, full: number) => Math.max(0, Math.min(1, n / full));

function CalmCenter({ meals, plants }: { meals: number; plants: number }) {
  return (
    <>
      <RollingNumber testID="calm-meals" value={meals} variant="display" weight="bold" tone="protein" align="center" />
      <AppText variant="small" weight="semibold" tone="secondary" align="center">
        {copy.calm.mealsWord(meals)}
      </AppText>
      <AppText variant="caption" weight="semibold" tone="secondary" align="center" testID="calm-plants">
        {copy.calm.plantsToday(plants)}
      </AppText>
    </>
  );
}

function ProteinCenter({ grams, targetG, hit }: { grams: number; targetG: number; hit: boolean }) {
  return (
    <>
      {hit ? <Icon name="trophy" tint={color.protein} /> : null}
      <RollingNumber testID="protein-number" value={Math.round(grams)} format={(n) => `${formatNumber(n)}g`} variant="display" weight="bold" tone="protein" align="center" />
      <AppText variant="small" weight="semibold" tone={hit ? 'protein' : 'secondary'} align="center" testID="protein-center-label">
        {copy.protein.centerOf(targetG)}
      </AppText>
    </>
  );
}

function OrbLabel({ calorie }: { calorie: CalorieState }) {
  const big = (value: number) => <RollingNumber testID="orb-number" value={value} variant="display" weight="bold" align="center" />;
  const label = (text: string) => (
    <AppText variant="small" weight="semibold" tone="secondary" align="center">
      {text}
    </AppText>
  );
  switch (calorie.kind) {
    case 'under':
      return (
        <>
          {big(calorie.kcal)}
          {label(copy.calories.underLabel)}
        </>
      );
    case 'over':
      return (
        <>
          {big(calorie.kcal)}
          {label(copy.calories.overLabel)}
        </>
      );
    case 'to_target':
      return (
        <>
          {big(calorie.kcal)}
          {label(copy.calories.toTargetLabel)}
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

const styles = sheet(() => ({
  next: { gap: spacing.md },
  feedGroup: { gap: spacing.md },
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  nudgeRow: { flexDirection: 'row', gap: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.md },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.lg, rowGap: spacing.xs, alignItems: 'center' },
  /** Protein first, also when a narrow phone needs two lines. */
  legendFlip: { flexDirection: 'row-reverse', flexWrap: 'wrap-reverse' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: size.pageDot, height: size.pageDot, borderRadius: radius.pill },
  meals: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.md,
    minHeight: size.touchMin,
  },
  addChipPressed: { backgroundColor: color.surfaceHigh },
  bonus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  freezeRow: { flexDirection: 'row', marginTop: spacing.xxs },
  flex: { flex: 1 },
}));
