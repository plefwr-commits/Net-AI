// Your moves (Stage 10), on Progress: this week's Power Up minutes with a bar per
// day, the week streak, personal bests (a "New" tag on any set this week) and
// your usual workouts, each logged again with one tap. Minutes and counts only:
// Progress never shows calories.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { isoWeekday, weekStart } from '@core/days.ts';
import { DISTANCE_ACTIVITIES, type DistanceBest } from '@core/distanceBests.ts';
import type { BestKey, FavoriteWorkout, Moves } from '@core/moves.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { GrowUp } from '@/components/GrowUp.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ActivityIcon } from '@/components/ActivityIcon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy, distanceBestValue } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing, withOpacity } from '@/theme/tokens.ts';

const BESTS: BestKey[] = ['longest', 'bestDayMinutes', 'bestWeekCount'];
const LOGGED_MS = 1800;

export function MovesCard({
  moves,
  favorites,
  today,
  onRepeat,
  distanceBests = [],
  imperial = false,
}: {
  moves: Moves;
  favorites: readonly FavoriteWorkout[];
  today: LocalDate;
  onRepeat: (favorite: FavoriteWorkout) => void;
  /** Stage 13: pace and distance bests, from Power Ups described with a distance. */
  distanceBests?: readonly DistanceBest[];
  imperial?: boolean;
}) {
  const [logged, setLogged] = useState<string | null>(null);
  useEffect(() => {
    if (!logged) return;
    const t = setTimeout(() => setLogged(null), LOGGED_MS);
    return () => clearTimeout(t);
  }, [logged]);

  const peak = Math.max(30, ...moves.week.map((d) => d.minutes));
  const more = moves.thisWeek.minutes - moves.lastWeekMinutes;
  const thisMonday = weekStart(today);

  return (
    <Card style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <RollingNumber variant="display" weight="bold" testID="moves-minutes" value={moves.thisWeek.minutes} from={0} format={copy.moves.minutes} />
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.moves.thisWeek}
          </AppText>
          {moves.lastWeekMinutes > 0 || moves.thisWeek.minutes > 0 ? (
            <AppText variant="small" weight="semibold" tone={more > 0 ? 'energy' : 'muted'} testID="moves-vs-last">
              {more > 0 ? copy.moves.vsLast(more) : copy.moves.lastWeek(moves.lastWeekMinutes)}
            </AppText>
          ) : null}
        </View>
        <View style={styles.streak} testID="moves-streak" accessible accessibilityLabel={moves.weekStreak > 0 ? copy.moves.weekStreak(moves.weekStreak) : copy.moves.weekStreakStart}>
          <LinearGradient colors={moves.weekStreak > 0 ? gradient.flame : [color.surfaceRaised, color.surfaceRaised]} style={styles.streakOrb}>
            <Icon name="flash" tint={moves.weekStreak > 0 ? color.onPrimary : color.textMuted} big />
          </LinearGradient>
          <AppText variant="caption" weight="semibold" tone={moves.weekStreak > 0 ? 'energy' : 'muted'} align="center">
            {moves.weekStreak > 0 ? copy.moves.weekStreak(moves.weekStreak) : copy.moves.weekStreakStart}
          </AppText>
        </View>
      </View>

      <View style={styles.bars} testID="moves-week">
        {moves.week.map((d, i) => {
          const future = d.date > today;
          const fill = d.minutes / peak;
          return (
            <View
              key={d.date}
              style={styles.barCol}
              accessible
              accessibilityLabel={copy.moves.day(copy.weekdays[isoWeekday(d.date) - 1], d.minutes)}
              testID={`moves-day-${d.date}`}
            >
              <View style={[styles.barTrack, d.date === today && styles.barToday]}>
                {d.minutes > 0 ? (
                  <GrowUp delayMs={i * duration.barStagger} style={[styles.barFill, { height: `${Math.max(12, Math.round(fill * 100))}%` }]}>
                    <LinearGradient colors={[gradient.protein[1], gradient.protein[0]]} style={styles.barGold} />
                  </GrowUp>
                ) : null}
              </View>
              <AppText variant="caption" weight={d.date === today ? 'bold' : 'semibold'} tone={future ? 'muted' : 'default'}>
                {copy.weekdays[isoWeekday(d.date) - 1].slice(0, 1)}
              </AppText>
            </View>
          );
        })}
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold" tone="gold">
          {copy.moves.bestsTitle}
        </AppText>
        <View style={styles.bests}>
          {BESTS.map((key) => {
            const value = moves.bests[key];
            const setOn = moves.bestsSetOn[key];
            const isNew = setOn !== null && setOn >= thisMonday;
            return (
              <View key={key} style={[styles.best, isNew && styles.bestNew]} testID={`best-${key}`}>
                <Icon name="trophy" tint={value > 0 ? color.gold : color.textMuted} />
                {value > 0 ? (
                  <AppText variant="bodyLarge" weight="semibold">
                    {copy.moves.bestValue[key](value)}
                  </AppText>
                ) : (
                  <AppText variant="small" weight="semibold" tone="secondary">
                    {copy.moves.noBest}
                  </AppText>
                )}
                <AppText variant="caption" tone="secondary">
                  {copy.moves.bests[key]}
                </AppText>
                {isNew ? (
                  <View style={styles.newTag}>
                    <AppText variant="caption" weight="semibold" style={styles.newText} testID={`best-${key}-new`}>
                      {copy.moves.newTag}
                    </AppText>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </View>

      {moves.total > 0 ? (
        <View style={styles.group} testID="distance-bests">
          <AppText variant="small" weight="semibold" tone="gold">
            {copy.moves.distanceTitle}
          </AppText>
          {distanceBests.length === 0 ? (
            <AppText variant="caption" tone="secondary" testID="distance-bests-hint">
              {copy.moves.distanceHint}
            </AppText>
          ) : (
            DISTANCE_ACTIVITIES.map((activity) => {
              const mine = distanceBests.filter((b) => b.activity === activity);
              if (mine.length === 0) return null;
              const isNew = mine.some((b) => b.date >= thisMonday);
              return (
                <View key={activity} style={[styles.distanceRow, isNew && styles.bestNew]} testID={`distance-best-${activity}`}>
                  <View style={styles.favIcon}>
                    <ActivityIcon activity={activity} tint={color.gold} />
                  </View>
                  <View style={styles.flex}>
                    <AppText weight="semibold">{copy.moves.distanceActivity[activity]}</AppText>
                    <AppText variant="small" tone="secondary">
                      {mine
                        .map((b) => (b.kind === 'farthest' ? copy.moves.farthest : copy.moves.fastest)(distanceBestValue(b, imperial)))
                        .join(' · ')}
                    </AppText>
                  </View>
                  {isNew ? (
                    <View style={styles.inlineTag}>
                      <AppText variant="caption" weight="semibold" style={styles.newText} testID={`distance-best-${activity}-new`}>
                        {copy.moves.newTag}
                      </AppText>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      ) : null}

      {favorites.length > 0 ? (
        <View style={styles.group}>
          <AppText variant="small" weight="semibold">
            {copy.moves.yoursTitle}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {copy.moves.yoursHint}
          </AppText>
          {favorites.map((f) => {
            const done = logged === f.key;
            const label = copy.moves.favorite(copy.workout.activities[f.activity], f.minutes);
            return (
              <Pressable
                key={f.key}
                testID={`repeat-${f.key}`}
                accessibilityRole="button"
                accessibilityLabel={`${label}. ${copy.moves.yoursHint}`}
                disabled={done}
                onPress={() => {
                  onRepeat(f);
                  setLogged(f.key);
                }}
                style={({ pressed }) => [styles.fav, done && styles.favDone, { opacity: pressed ? opacity.pressed : opacity.full }]}
              >
                <View style={styles.favIcon}>
                  <ActivityIcon activity={f.activity} tint={color.workout} />
                </View>
                <View style={styles.flex}>
                  <AppText weight="semibold">{label}</AppText>
                  <AppText variant="caption" tone="secondary">
                    {copy.workout.intensities[f.intensity]} · {copy.moves.times(f.times)}
                  </AppText>
                </View>
                {done ? (
                  <AppText variant="small" weight="semibold" tone="energy" testID={`repeat-${f.key}-done`}>
                    {copy.moves.logged}
                  </AppText>
                ) : (
                  <Icon name="repeat" tint={color.accent} />
                )}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <AppText tone="secondary" testID="moves-empty">
          {copy.moves.empty}
        </AppText>
      )}

      <PrimaryButton testID="moves-power-up" label={copy.moves.powerUp} onPress={() => router.push('/workout')} leading={<Icon name="flash" tint={color.onPrimary} small />} />
    </Card>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.lg },
  flex: { flex: 1 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  streak: { alignItems: 'center', gap: spacing.xs, width: size.badge * 0.8 },
  streakOrb: { width: size.statIcon * 1.6, height: size.statIcon * 1.6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  barCol: { flex: 1, alignItems: 'center', gap: spacing.xs },
  barTrack: {
    width: size.progressBar,
    height: size.progressChart / 2,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barToday: { borderWidth: size.borderWidth, borderColor: color.text },
  barFill: { width: '100%', borderRadius: radius.md, overflow: 'hidden' },
  barGold: { flex: 1 },
  group: { gap: spacing.sm },
  bests: { flexDirection: 'row', gap: spacing.sm },
  best: {
    flex: 1,
    gap: spacing.xxs,
    padding: spacing.sm,
    borderRadius: radius.box,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  bestNew: { borderColor: color.gold, backgroundColor: withOpacity(color.gold, opacity.track) },
  newTag: { position: 'absolute', top: spacing.xs, right: spacing.xs, borderRadius: radius.pill, backgroundColor: color.gold, paddingHorizontal: spacing.xs },
  newText: { color: color.onPrimary },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.md,
  },
  inlineTag: { borderRadius: radius.pill, backgroundColor: color.gold, paddingHorizontal: spacing.xs },
  fav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.box,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  favDone: { borderColor: color.energy },
  favIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, backgroundColor: color.workoutSoft, alignItems: 'center', justifyContent: 'center' },
}));
