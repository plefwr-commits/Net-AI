// Your progress, from the data Home already has (no request). It opens with one
// sentence about the last 7 days and one next step (WeekStoryCard.tsx); the
// numbers, the chart and the last 4 weeks come after. Only what's worth
// repeating: never calories, weight or "days under max". Levels, badges and
// trophies are on the Rewards page, one tap from here.
// Each day of the 4-week grid (WeekGrid.tsx) opens its day sheet (Stage 9). Your
// moves (Stage 10) shows Power Up minutes, bests and your workouts to repeat.
// The first time a week is seen it opens in order: its story, the next step, then
// the numbers counting up. What's further down waits to be scrolled to.

import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { Fragment, type ReactNode, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, toAppDay, weekStart as weekStartOf } from '@core/days.ts';
import { fullnessWeek } from '@core/fullness.ts';
import { badgesFor, badgeStats } from '@core/badges.ts';
import { distanceBests } from '@core/distanceBests.ts';
import { levelFor, allXp } from '@core/levels.ts';
import { cardsHeld } from '@core/foodCards.ts';
import { weekOrbs } from '@core/dayOrbs.ts';
import { buildMoves, favoriteWorkouts } from '@core/moves.ts';
import { buildProgress, PROGRESS_DAYS } from '@core/progress.ts';
import { ageOn } from '@core/eligibility.ts';

import { track } from '@/analytics/index.ts';
import { useCalm } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { SeenSection } from '@/components/SeenSection.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { FlameIcon, flameTier } from '@/components/StreakFlame.tsx';
import { FreezeCrystals } from '@/components/FreezeCrystal.tsx';
import { towardNext } from '@core/freezes.ts';
import { FREEZE_EVERY, FREEZE_MAX } from '@core/streak.ts';
import { copy } from '@/copy/en-US.ts';
import { HoldingScreen } from '@/components/Holding.tsx';
import { useDaySheet } from '@/days/useDaySheet.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { useKind } from '@/kind/kind.ts';
import { type WeekNow, weekNow } from '@/progress/weekNow.ts';
import { storyId, useWeekTold } from '@/progress/weekTold.ts';
import { useWeekTests } from '@/why/weekTests.ts';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { PlatesEntry } from '@/screens/photos/PlatesEntry.tsx';
import { WrappedEntry } from '@/screens/wrapped/WeekWrappedScreen.tsx';
import { useGifts } from '@/rewards/gifts.ts';
import { wrappedFor } from '@/wrapped/weekWrapped.ts';
import { keptBadgesStore } from '@/badges/badgeState.ts';
import { useStore } from '@/state/store.ts';
import { DaySheetHost } from '@/screens/home/DaySheetHost.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { logWorkout } from '@/workouts/workoutActions.ts';
import { useRecovery } from '@/recovery/recovery.ts';
import { muscleNow } from '@/recovery/recoveryNow.ts';
import { MuscleWeeks } from '@/screens/recovery/MuscleCard.tsx';

import { MovesCard } from './MovesCard.tsx';
import { ShareSheet } from './ShareSheet.tsx';
import { ProteinBars } from './ProteinBars.tsx';
import { WeekGrid } from './WeekGrid.tsx';
import { WeekStepCard, WeekStoryCard } from './WeekStoryCard.tsx';

const MINUTE_MS = 60_000;

/** One view at a time, so each is a screen or two long. ?view= opens one. */
const PROGRESS_VIEWS = ['week', 'moves'] as const;
type ProgressView = (typeof PROGRESS_VIEWS)[number];

const START: { key: 'protein' | 'streak' | 'gift'; icon: IconName }[] = [
  { key: 'protein', icon: 'bar-chart-outline' },
  { key: 'streak', icon: 'flame-outline' },
  { key: 'gift', icon: 'gift-outline' },
];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** One number of the week: big, with what it counts under it. The first time, it counts up to it from one: never from a zero. */
function Stat({ label, n, says, counts, testID }: { label: string; n: number; says: (n: number) => string; counts: boolean; testID: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${says(n)}`} testID={testID}>
      <RollingNumber value={n} from={counts ? 1 : n} format={says} delayMs={counts ? duration.weekNumbers : 0} variant="headline" weight="bold" align="center" numberOfLines={1} adjustsFontSizeToFit />
      <AppText variant="caption" weight="semibold" tone="secondary" align="center">
        {label}
      </AppText>
    </View>
  );
}

/** A streak of this many days is worth calling her longest. */
const LONG_ENOUGH = 3;

const ALSO: Record<WeekNow['also'][number]['key'], { testID: string; label: string }> = {
  logged: { testID: 'progress-days', label: copy.progress.daysLogged },
  protein: { testID: 'progress-protein', label: copy.progress.proteinDays },
  moved: { testID: 'progress-moved', label: copy.weekStory.activeDays },
  kind: { testID: 'progress-kind', label: copy.weekStory.kindDays },
  flips: { testID: 'progress-swaps', label: copy.progress.swaps },
};

/** What else the week had, beside what the sentence says. Never a zero, and never one number on its own. */
function AlsoThisWeek({ also, opens, children }: { also: WeekNow['also']; opens: boolean; /** The streak. */ children: ReactNode }) {
  const delayMs = opens ? duration.weekNumbers : 0;
  if (also.length < 2) {
    return children ? (
      <FadeIn delayMs={delayMs} rise={opens}>
        {children}
      </FadeIn>
    ) : null;
  }
  return (
    <FadeIn delayMs={delayMs} rise={opens}>
      <Section title={copy.weekStory.also}>
        <Card style={styles.stats} testID="progress-also">
          {also.map(({ key, n }, i) => (
            <Fragment key={key}>
              {i > 0 ? <View style={styles.rule} /> : null}
              <Stat testID={ALSO[key].testID} label={ALSO[key].label} n={n} says={key === 'logged' ? (shown) => copy.progress.daysLoggedValue(shown, PROGRESS_DAYS) : String} counts={opens} />
            </Fragment>
          ))}
        </Card>
        {children}
      </Section>
    </FadeIn>
  );
}

/** Before anything is logged there are no numbers to show, so no zeros and no locks: what grows here, and the way to start it. */
function ProgressStart({ tab }: { tab: boolean }) {
  const t = copy.progress;
  return (
    <Screen tab={tab} back={tab ? undefined : goBack} footer={<PrimaryButton testID="progress-first-meal" label={t.startButton} onPress={() => router.push('/log')} leading={<Icon name="camera" tint={color.onPrimary} />} />}>
      <ScreenHeader title={t.startTitle} line={t.startLine} testID="progress-start" />
      <Card style={styles.start}>
        {START.map(({ key, icon }) => (
          <View key={key} style={styles.startRow}>
            <IconTile name={icon} tone="accent" />
            <View style={styles.startText}>
              <AppText weight="semibold">{t.startThings[key].title}</AppText>
              <AppText variant="small" tone="secondary">
                {t.startThings[key].line}
              </AppText>
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

export function ProgressScreen({ inTab = false }: { inTab?: boolean }) {
  const profile = useProfile();
  const data = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const kept = useStore(keptBadgesStore);
  const [sharing, setSharing] = useState(false);
  // The view someone taps wins until another way in asks for one (?at= tells two asks apart).
  const params = useLocalSearchParams<{ view?: string; at?: string }>();
  const [picked, setPicked] = useState<{ asked: string | undefined; view: ProgressView } | null>(null);
  const asked = PROGRESS_VIEWS.find((v) => v === params.view) ?? 'week';
  const view = picked && picked.asked === params.at ? picked.view : asked;
  const { record: gifts } = useGifts();
  const checkins = useCheckins();
  const daySheet = useDaySheet(useIsFocused());
  const calm = useCalm();
  const recoveryKept = useRecovery();
  const foods = useFoodsNow();
  const kind = useKind();
  const { tests, loaded: testsLoaded } = useWeekTests();
  const told = useWeekTold();
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    track('progress_viewed');
  }, []);

  if (!profile || !foods) return <Redirect href="/" />;
  // The sentence waits for everything it could be about, so it never changes while it's being read.
  if (waiting || foods.waiting || !kind.loaded || !testsLoaded) return <HoldingScreen title={copy.progress.title} tab={inTab} />;

  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const today = toAppDay(nowMs, timeZone).date;
  const fullness = fullnessWeek(calm.fullness, addDays(today, -6), today);
  const progress = buildProgress({
    days: merged.days,
    today,
    proteinTargetG: state.targets.proteinG,
  });
  const level = levelFor(allXp(merged));
  const badges = badgesFor(
    badgeStats({
      days: merged.days,
      proteinTargetG: state.targets.proteinG,
      swapCount: merged.swapCount,
      bestStreak: state.streak.best,
      powerUps: merged.workoutDays.reduce((n, d) => n + d.count, 0),
    }),
    kept,
  );
  // Between streaks the best one is what there is to show: never a zero.
  const best = Math.max(state.streak.best, state.streak.current);
  const streakGoing = state.streak.current > 0;
  const streakTitle = streakGoing ? `${copy.progress.streak}: ${copy.progress.streakValue(state.streak.current)}` : copy.weekStory.bestStreak(best);
  const { current } = state.streak;
  const streakLine = !streakGoing
    ? copy.weekStory.newStreak
    : best > current
      ? copy.progress.bestStreak(best)
      : current >= LONG_ENOUGH
        ? copy.weekStory.longestStreak
        : copy.weekStory.youngStreak;
  // Stage 48: the muscle streak's last eight weeks, once they've lifted lately (or have a streak).
  const { muscle } = muscleNow({
    workouts: [...merged.workouts.values()],
    days: merged.days,
    today,
    age: ageOn(profile.birthDate, today),
    proteinTargetG: state.targets.proteinG,
    keptWeeks: recoveryKept.lockedWeeks,
    glp1On: false,
  });
  const orbs = weekOrbs(merged.days, today, state.targets.proteinG);
  // Stage 27: the last full week's story, or this week so far when that one is empty.
  const lastWrapped = wrappedFor({ profile, merged, state, timeZone, nowMs, checkins });
  const wrappedWeekStart = lastWrapped.daysLogged > 0 ? lastWrapped.weekStart : weekStartOf(today);

  if (merged.days.length === 0 && merged.meals.size === 0 && merged.workoutDays.length === 0) return <ProgressStart tab={inTab} />;

  const now = weekNow({ foods, merged, state, kind: kind.days, mornings: checkins, tests, numbersOff: calm.numbersOff, flips: progress.swaps });
  // With no protein in seven days there's no chart to draw: the sentence says how the week was.
  // Under a sentence about protein, it draws the same seven days the sentence counts.
  const drawn = now.story.key === 'protein' ? buildProgress({ days: merged.days, today: now.story.until, proteinTargetG: state.targets.proteinG }) : progress;
  const opens = !reduceMotion && told !== storyId(today, now.story);
  const chart = (go: boolean, delayMs: number) =>
    drawn.bestDay ? (
      <>
        <ProteinBars days={drawn.days} targetG={state.targets.proteinG} today={today} go={go} delayMs={delayMs} />
        {/* One day on its own isn't the best of anything. */}
        {drawn.days.filter((d) => d.proteinG > 0).length > 1 ? (
          <AppText variant="small" weight="semibold" tone="protein" testID="best-day">
            {copy.progress.bestDay(copy.weekdays[drawn.bestDay.weekday - 1], drawn.bestDay.proteinG)}
          </AppText>
        ) : null}
      </>
    ) : null;

  return (
    <View style={styles.root}>
      <Screen tab={inTab} back={inTab ? undefined : goBack}>
        <ScreenHeader title={copy.progress.title} />
        <Segmented testID="progress-view" options={PROGRESS_VIEWS.map((v) => ({ value: v, label: copy.progress.views[v] }))} value={view} onChange={(v) => setPicked({ asked: params.at, view: v })} />

        {view === 'week' ? (
          <>
            {/* How the week went, then the one thing to do next. Numbers and charts come after. */}
            <View style={styles.top}>
              <FadeIn style={styles.over}>
                <WeekStoryCard story={now.story} today={today} numbersOff={calm.numbersOff} chart={chart(true, opens ? duration.weekWait : 0)} opens={opens} />
              </FadeIn>
              <FadeIn delayMs={opens ? duration.weekStep : duration.normal} rise={opens}>
                <WeekStepCard now={now} wrappedWeek={wrappedWeekStart} />
              </FadeIn>
            </View>

            <AlsoThisWeek also={now.also} opens={opens}>
              {best > 0 ? (
                <Pressable
                  testID="progress-streak"
                  accessibilityRole="button"
                  accessibilityLabel={`${streakTitle}. ${streakLine.replace(/\.$/, '')}. ${copy.freezes.crystalsLabel(state.streak.freezes, FREEZE_MAX)}`}
                  accessibilityHint={copy.freezes.openHint}
                  onPress={() => router.push({ pathname: '/freezes', params: { from: 'progress' } })}
                  style={({ pressed }) => [styles.streak, { opacity: pressed ? opacity.pressed : opacity.full }]}
                >
                  <FlameIcon lit={state.streak.current > 0} tier={flameTier(state.streak.current)} />
                  <View style={styles.flex}>
                    <RollingNumber
                      value={streakGoing ? current : best}
                      from={opens ? 1 : streakGoing ? current : best}
                      format={(days) => (streakGoing ? `${copy.progress.streak}: ${copy.progress.streakValue(days)}` : copy.weekStory.bestStreak(days))}
                      delayMs={opens ? duration.weekNumbers : 0}
                      variant="bodyLarge"
                      weight="semibold"
                    />
                    <AppText variant="small" tone="secondary">
                      {streakLine}
                    </AppText>
                  </View>
                  <FreezeCrystals
                    held={state.streak.freezes}
                    max={FREEZE_MAX}
                    toward={towardNext(state.streak, FREEZE_EVERY)}
                    every={FREEZE_EVERY}
                    accessibilityLabel={copy.freezes.crystalsLabel(state.streak.freezes, FREEZE_MAX)}
                    testID="progress-freezes"
                  />
                  <Icon name="chevron-forward" tint={color.textMuted} small />
                </Pressable>
              ) : null}
            </AlsoThisWeek>

            {/* Stage 45: with numbers off, the protein chart steps aside for hunger and fullness. */}
            {calm.numbersOff ? (
              <Section title={copy.calm.fullnessTitle}>
                <Card style={styles.card} testID="progress-calm">
                  <AppText weight="semibold" tone={fullness.rated > 0 ? 'protein' : 'muted'} testID="progress-fullness">
                    {fullness.rated > 0 ? copy.calm.fullnessWeek(fullness.comfy, fullness.rated) : copy.calm.fullnessHint}
                  </AppText>
                  <AppText variant="small" tone="secondary">
                    {copy.calm.progressNote}
                  </AppText>
                </Card>
              </Section>
            ) : now.story.key === 'protein' || !progress.bestDay ? null : (
              <SeenSection title={copy.progress.chartTitle}>{(seen) => <Card style={styles.card}>{chart(seen, opens ? duration.weekNumbers : 0)}</Card>}</SeenSection>
            )}

            <SeenSection title={copy.progress.gridTitle}>
              {(seen) => (
                <Card style={styles.card}>
                  <WeekGrid
                    grid={progress.grid}
                    today={today}
                    go={seen}
                    onOpen={(date) => {
                      daySheet.open(date);
                      track('day_orb_opened', { today: date === today, from: 'progress' });
                    }}
                  />
                </Card>
              )}
            </SeenSection>
            <LinkGroup>
              {/* One way in is enough when the next step already opens it. */}
              {now.step.key === 'story' ? null : <WrappedEntry weekStart={wrappedWeekStart} />}
              <LinkRow testID="rewards-entry" icon="gift-outline" title={copy.rewards.title} line={copy.rewards.entry(copy.levels.badge(level.level), cardsHeld(gifts.opened).length)} onPress={() => router.push('/rewards')} />
              <PlatesEntry />
              <LinkRow testID="open-share" icon="share-outline" title={copy.share.button} line={copy.weekStory.shareLine} onPress={() => setSharing(true)} />
            </LinkGroup>
          </>
        ) : null}

        {view === 'moves' ? (
          <>
            <Section title={copy.moves.title}>
              <MovesCard
                moves={buildMoves(merged.workoutDays, today)}
                favorites={favoriteWorkouts([...merged.workouts.values()])}
                today={today}
                onRepeat={(f) => logWorkout({ activity: f.activity, intensity: f.intensity, minutes: f.minutes, weightKg: profile.weightKg })}
                distanceBests={distanceBests(merged.distanceWorkouts)}
                imperial={profile.unitPreference === 'imperial'}
              />
            </Section>

            {muscle?.mode === 'streak' ? (
              <Section title={copy.muscle.progressTitle}>
                <MuscleWeeks muscle={muscle} />
              </Section>
            ) : null}
          </>
        ) : null}
      </Screen>
      {sharing ? (
        <ShareSheet
          card={{
            level: level.level,
            streak: state.streak.current,
            proteinDays: orbs.filter((o) => o.hit).length,
            badges: badges.filter((b) => b.tier > 0).length,
            orbs,
          }}
          onClose={() => setSharing(false)}
        />
      ) : null}
      <DaySheetHost sheet={daySheet} merged={merged} today={today} timeZone={timeZone} proteinTargetG={state.targets.proteinG} showCalories={false} />
    </View>
  );
}

const styles = sheet(() => ({
  root: { flex: 1 },
  top: { gap: spacing.md },
  // The story's petals drift down over the card under it.
  over: { zIndex: 1 },
  stats: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.none, paddingHorizontal: spacing.sm },
  stat: { flex: 1, gap: spacing.xxs, paddingHorizontal: spacing.xs },
  rule: { width: size.hairline, backgroundColor: color.border },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.rowMin,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  card: { gap: spacing.md },
  start: { gap: spacing.xl },
  startRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  startText: { flex: 1, gap: spacing.xxs },
  flex: { flex: 1 },
}));
