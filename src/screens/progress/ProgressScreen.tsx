// Your progress: the last 7 days and the last 4 weeks, from the data Home
// already has (no request). Only what's worth repeating: days logged, protein,
// swaps, streaks and milestones. Never calories, weight or "days under max".
// Each day of the 4-week grid opens its day sheet (Stage 9). Your moves (Stage
// 10) shows Power Up minutes, bests and your workouts to repeat.

import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, isoWeekday, toAppDay, weekStart as weekStartOf } from '@core/days.ts';
import { fullnessWeek } from '@core/fullness.ts';
import { badgesFor, badgeStats } from '@core/badges.ts';
import { distanceBests } from '@core/distanceBests.ts';
import { levelFor, allXp } from '@core/levels.ts';
import { MILESTONE_KEYS } from '@core/milestones.ts';
import { weekOrbs } from '@core/dayOrbs.ts';
import { buildMoves, favoriteWorkouts } from '@core/moves.ts';
import { buildProgress, type GridState, PROGRESS_DAYS } from '@core/progress.ts';
import { ageOn } from '@core/eligibility.ts';

import { track } from '@/analytics/index.ts';
import { useCalm } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { LinkGroup } from '@/components/LinkRow.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { FlameIcon, flameTier } from '@/components/StreakFlame.tsx';
import { FreezeCrystals } from '@/components/FreezeCrystal.tsx';
import { towardNext } from '@core/freezes.ts';
import { FREEZE_EVERY, FREEZE_MAX } from '@core/streak.ts';
import { copy, formatNumber, levelName } from '@/copy/en-US.ts';
import { LevelBadge } from '@/components/LevelBadge.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { useDaySheet } from '@/days/useDaySheet.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { PlatesEntry } from '@/screens/photos/PlatesEntry.tsx';
import { WrappedEntry } from '@/screens/wrapped/WeekWrappedScreen.tsx';
import { SeasonEntry } from '@/screens/seasons/SeasonScreen.tsx';
import { seasonHistory, seasonNow } from '@/seasons/seasonState.ts';
import { wrappedFor } from '@/wrapped/weekWrapped.ts';
import { keptBadgesStore } from '@/badges/badgeState.ts';
import { useStore } from '@/state/store.ts';
import { DaySheetHost } from '@/screens/home/DaySheetHost.tsx';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { logWorkout } from '@/workouts/workoutActions.ts';
import { useRecovery } from '@/recovery/recovery.ts';
import { muscleNow } from '@/recovery/recoveryNow.ts';
import { MuscleWeeks } from '@/screens/recovery/MuscleCard.tsx';

import { BadgeGrid } from './BadgeGrid.tsx';
import { MovesCard } from './MovesCard.tsx';
import { ShareSheet } from './ShareSheet.tsx';
import { ProteinBars } from './ProteinBars.tsx';

const MINUTE_MS = 60_000;
const CELL: Record<GridState, string> = colorMap(() => ({
  none: color.surfaceRaised,
  logged: color.accentSoft,
  protein: color.protein,
}));

/** One view at a time, so each is a screen or two long. ?view= opens one (your level opens Wins). */
const PROGRESS_VIEWS = ['week', 'wins', 'moves'] as const;
type ProgressView = (typeof PROGRESS_VIEWS)[number];

const START: { key: 'protein' | 'streak' | 'wins'; icon: IconName }[] = [
  { key: 'protein', icon: 'bar-chart-outline' },
  { key: 'streak', icon: 'flame-outline' },
  { key: 'wins', icon: 'medal-outline' },
];

function dayTitle(date: string) {
  const [, month, day] = date.split('-').map(Number);
  return copy.days.title(copy.weekdays[isoWeekday(date) - 1], copy.monthsLong[month - 1], day);
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** One number of the week: big, with what it counts under it. */
function Stat({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`} testID={testID}>
      <AppText variant="headline" weight="bold" align="center" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      <AppText variant="caption" weight="semibold" tone="secondary" align="center">
        {label}
      </AppText>
    </View>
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
  const [how, setHow] = useState(false);
  const checkins = useCheckins();
  const daySheet = useDaySheet(useIsFocused());
  const calm = useCalm();
  const recoveryKept = useRecovery();

  useEffect(() => {
    track('progress_viewed');
  }, []);

  if (!profile) return <Redirect href="/" />;
  if (waiting) return <HoldingScreen title={copy.progress.title} line={copy.progress.subtitle} tab={inTab} />;

  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const today = toAppDay(nowMs, timeZone).date;
  const fullness = fullnessWeek(calm.fullness, addDays(today, -6), today);
  const progress = buildProgress({
    days: merged.days,
    today,
    proteinTargetG: state.targets.proteinG,
  });
  const earned = MILESTONE_KEYS.filter((k) => merged.milestonesShown.has(k));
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
  const streakValue = copy.progress.streakValue(state.streak.current);
  const bestStreak = copy.progress.bestStreak(Math.max(state.streak.best, state.streak.current));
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

  return (
    <View style={styles.root}>
      <Screen
        tab={inTab}
        back={inTab ? undefined : goBack}
        footer={
          <PrimaryButton
            testID="open-share"
            label={copy.share.button}
            onPress={() => setSharing(true)}
            leading={<Icon name="share-outline" tint={color.onPrimary} />}
          />
        }
      >
        <ScreenHeader title={copy.progress.title} line={copy.progress.subtitle} />
        <Segmented testID="progress-view" options={PROGRESS_VIEWS.map((v) => ({ value: v, label: copy.progress.views[v] }))} value={view} onChange={(v) => setPicked({ asked: params.at, view: v })} />

        {view === 'week' ? (
          <>
            {/* The numbers come first: this week, then the streak. */}
            <View style={styles.section}>
              <Card style={styles.stats}>
                <Stat testID="progress-days" label={copy.progress.daysLogged} value={copy.progress.daysLoggedValue(progress.daysLogged, PROGRESS_DAYS)} />
                <View style={styles.rule} />
                <Stat testID="progress-protein" label={copy.progress.proteinDays} value={String(progress.proteinDaysHit)} />
                <View style={styles.rule} />
                <Stat testID="progress-swaps" label={copy.progress.swaps} value={formatNumber(progress.swaps)} />
              </Card>
              <Pressable
                testID="progress-streak"
                accessibilityRole="button"
                accessibilityLabel={`${copy.progress.streak}: ${streakValue}. ${bestStreak}. ${copy.freezes.crystalsLabel(state.streak.freezes, FREEZE_MAX)}`}
                accessibilityHint={copy.freezes.openHint}
                onPress={() => router.push({ pathname: '/freezes', params: { from: 'progress' } })}
                style={({ pressed }) => [styles.streak, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <FlameIcon lit={state.streak.current > 0} tier={flameTier(state.streak.current)} />
                <View style={styles.flex}>
                  <AppText variant="bodyLarge" weight="semibold">
                    {`${copy.progress.streak}: ${streakValue}`}
                  </AppText>
                  <AppText variant="small" tone="secondary">
                    {bestStreak}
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
            </View>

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
            ) : (
              <Section title={copy.progress.chartTitle}>
                <Card style={styles.card}>
                  <ProteinBars days={progress.days} targetG={state.targets.proteinG} today={today} />
                  <AppText variant="small" weight="semibold" tone={progress.bestDay ? 'protein' : 'muted'} testID="best-day">
                    {progress.bestDay
                      ? copy.progress.bestDay(copy.weekdays[progress.bestDay.weekday - 1], progress.bestDay.proteinG)
                      : copy.progress.noProteinYet}
                  </AppText>
                </Card>
              </Section>
            )}

            <Section title={copy.progress.gridTitle}>
              <Card style={styles.card}>
                <View style={styles.weeks} testID="progress-grid">
                  {[0, 1, 2, 3].map((week) => (
                    <View key={week} style={styles.week}>
                      {progress.grid.slice(week * 7, week * 7 + 7).map((cell) => (
                        <Pressable
                          key={cell.date}
                          testID={`cell-${cell.date}`}
                          accessibilityRole="button"
                          accessibilityLabel={copy.progress.cell(dayTitle(cell.date), cell.state)}
                          onPress={() => {
                            daySheet.open(cell.date);
                            track('day_orb_opened', { today: cell.date === today, from: 'progress' });
                          }}
                          style={({ pressed }) => [
                            styles.cell,
                            { backgroundColor: CELL[cell.state], opacity: pressed ? opacity.pressed : opacity.full },
                            cell.date === today ? styles.todayCell : null,
                          ]}
                        />
                      ))}
                    </View>
                  ))}
                </View>
                <View style={styles.legend}>
                  <View style={[styles.swatch, { backgroundColor: CELL.logged }]} />
                  <AppText variant="caption" tone="secondary">
                    {copy.progress.legendLogged}
                  </AppText>
                  <View style={[styles.swatch, { backgroundColor: CELL.protein }]} />
                  <AppText variant="caption" tone="secondary">
                    {copy.progress.legendProtein}
                  </AppText>
                </View>
                <AppText variant="caption" tone="secondary">
                  {copy.progress.gridHint}
                </AppText>
              </Card>
            </Section>
            <LinkGroup>
              <WrappedEntry weekStart={wrappedWeekStart} />
            </LinkGroup>
          </>
        ) : null}

        {view === 'wins' ? (
          <>
            <Card style={styles.card}>
              <View style={styles.levelRow} testID="progress-level">
                <LevelBadge progress={level} />
                <View style={styles.flex}>
                  <AppText variant="bodyLarge" weight="semibold">
                    {`${copy.levels.badge(level.level)}: ${levelName(level.level)}`}
                  </AppText>
                  <AppText variant="small" tone="secondary">
                    {copy.levels.toNext(level.intoLevel, level.forNext, level.level + 1)}
                  </AppText>
                </View>
              </View>
              <View style={styles.xpTrack}>
                <View style={[styles.xpFill, { width: `${Math.round(level.progress * 100)}%` }]} />
              </View>
              <AppText variant="caption" weight="semibold" tone="secondary">
                {copy.levels.total(level.xp)}
              </AppText>
              <TextLink inline testID="xp-how" label={copy.levels.howTitle} onPress={() => setHow((on) => !on)} />
              {how ? (
                <View style={styles.how} testID="xp-how-list">
                  {copy.levels.how.map((line) => (
                    <AppText key={line} variant="small" tone="secondary">
                      {line}
                    </AppText>
                  ))}
                </View>
              ) : null}
            </Card>

            <Section title={copy.badges.title}>
              <Card style={styles.card}>
                <BadgeGrid badges={badges} />
              </Card>
            </Section>

            {earned.length > 0 ? (
              <Section title={copy.progress.milestonesTitle}>
                <View style={styles.badges}>
                  {earned.map((key) => (
                    <View key={key} style={styles.badge} testID={`earned-${key}`}>
                      <Icon name="medal" tint={color.gold} />
                      <AppText variant="small" weight="semibold">
                        {copy.milestones[key].title}
                      </AppText>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}
            <LinkGroup>
              <SeasonEntry now={seasonNow(today, merged, state, timeZone)} trophies={seasonHistory(today, merged, state, timeZone).filter((h) => h.trophy !== null).length} />
              <PlatesEntry />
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
  section: { gap: spacing.sm },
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
  weeks: { gap: spacing.xs },
  week: { flexDirection: 'row', gap: spacing.xs },
  cell: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: size.progressCell * 2,
    borderRadius: radius.sm,
  },
  todayCell: { borderWidth: size.borderWidth, borderColor: color.text },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: {
    width: size.pageDot * 2,
    height: size.pageDot * 2,
    borderRadius: radius.sm,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  xpTrack: {
    height: size.pageDot,
    borderRadius: radius.pill,
    backgroundColor: color.ringTrack,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: color.gold,
  },
  how: { gap: spacing.xxs },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.proteinSoft,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
}));
