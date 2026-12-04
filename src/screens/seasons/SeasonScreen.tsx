// Seasons (Stage 28): four weeks, one theme, a twelve-tier track.
//   The hero: the season's colors, its name, how many days to go, and a big
//   tier emblem with the bar to the next tier filling up.
//   This season's bonus: what earns extra, and how much it has earned so far.
//   The track: twelve stickers, lit as they unlock, the next one pulsing, and
//   trophies at tiers 4, 8 and 12.
//   How to earn points, and the trophy shelf of seasons gone by.
// Points only ever come from doing things (never from eating less). Reduce
// Motion: nothing pulses or fills, it is just there.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { toAppDay } from '@core/days.ts';
import { daysToGo, POINTS_PER_TIER, type SeasonTheme, TIER_COUNT, trophyFor, TROPHY_TIERS, type TrophyRank } from '@core/seasons.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { seasonHistory, type SeasonNow, seasonNow } from '@/seasons/seasonState.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE_MS = 60_000;
const STAGGER_MS = 40;
const PER_ROW = 4;

export const THEME_ICON: Record<SeasonTheme, IconName> = {
  protein: 'barbell',
  move: 'flash',
  chef: 'restaurant',
  flip: 'swap-horizontal',
  early: 'sunny',
  streak: 'flame',
};
export const THEME_COLORS: Record<SeasonTheme, readonly [string, string]> = {
  protein: gradient.protein,
  move: gradient.energy,
  chef: gradient.flame,
  flip: gradient.swap,
  early: gradient.flame,
  streak: gradient.flameHot,
};
/** One sticker per tier; tiers 4, 8 and 12 are trophies. */
export const STICKER_ICON: readonly IconName[] = ['sparkles', 'leaf', 'star', 'trophy', 'rocket', 'diamond', 'planet', 'trophy', 'flame', 'flash', 'ribbon', 'trophy'];
const TROPHY_COLORS: Record<TrophyRank, readonly [string, string]> = {
  bronze: gradient.flame,
  silver: gradient.swap,
  gold: gradient.protein,
};

export function rankOf(tier: number): string {
  if (tier >= TIER_COUNT) return copy.seasons.ranks.champion;
  if (tier >= 8) return copy.seasons.ranks.pro;
  if (tier >= 4) return copy.seasons.ranks.contender;
  if (tier >= 1) return copy.seasons.ranks.rookie;
  return copy.seasons.ranks.start;
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function SeasonScreen() {
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  if (!profile) return <Redirect href="/" />;
  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const today = toAppDay(nowMs, timeZone).date;
  const now = seasonNow(today, merged, state, timeZone);
  const history = seasonHistory(today, merged, state, timeZone);
  return <SeasonView now={now} toGo={daysToGo(now.season, today)} history={history} />;
}

function SeasonView({ now, toGo, history }: { now: SeasonNow; toGo: number; history: ReturnType<typeof seasonHistory> }) {
  const { season, points, tier } = now;
  const theme = copy.seasons.themes[season.theme];
  const colors = THEME_COLORS[season.theme];
  useEffect(() => {
    track('season_viewed', { season: season.number, tier: tier.tier });
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const trophies = history.filter((h) => h.trophy !== null);

  return (
    <Screen glow="energy" footer={<TextLink label={copy.seasons.back} onPress={leave} testID="season-back" />}>
      <FadeIn>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero} testID="season-hero">
          <View style={styles.heroTop}>
            <View style={styles.pill}>
              <Icon name={THEME_ICON[season.theme]} tint={color.onPrimary} small />
              <AppText variant="caption" weight="extrabold" tone="onPrimary">
                {copy.seasons.number(season.number)}
              </AppText>
            </View>
            <View style={styles.pill}>
              <Icon name="time-outline" tint={color.onPrimary} small />
              <AppText variant="caption" weight="extrabold" tone="onPrimary" testID="season-days">
                {copy.seasons.daysToGo(toGo)}
              </AppText>
            </View>
          </View>
          <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header">
            {theme.name}
          </AppText>
          <AppText weight="bold" tone="onPrimary">
            {theme.line}
          </AppText>
          <View style={styles.heroBody}>
            <TierEmblem tier={tier.tier} />
            <View style={styles.flex}>
              <AppText variant="title" weight="extrabold" tone="onPrimary" testID="season-rank">
                {rankOf(tier.tier)}
              </AppText>
              <RollingNumber
                value={points.total}
                from={0}
                format={copy.seasons.points}
                variant="bodyLarge"
                weight="extrabold"
                tone="onPrimary"
                testID="season-points"
              />
            </View>
          </View>
          <TierBar progress={tier.progress} />
          <AppText variant="small" weight="bold" tone="onPrimary" testID="season-next">
            {tier.tier >= TIER_COUNT
              ? copy.seasons.top
              : tier.tier === 0 && points.total === 0
                ? copy.seasons.notStarted
                : copy.seasons.toNext(tier.forNext - tier.intoTier, tier.tier + 1)}
          </AppText>
        </LinearGradient>
      </FadeIn>

      <FadeIn delayMs={duration.fast}>
        <Card style={styles.card} testID="season-bonus">
          <View style={styles.row}>
            <LinearGradient colors={colors} style={styles.dot}>
              <Icon name={THEME_ICON[season.theme]} tint={color.onPrimary} small />
            </LinearGradient>
            <View style={styles.flex}>
              <AppText variant="caption" weight="extrabold" tone="muted">
                {copy.seasons.bonusTitle}
              </AppText>
              <AppText weight="extrabold">{theme.bonus}</AppText>
            </View>
          </View>
          <AppText variant="small" tone={points.bonusCount > 0 ? 'energy' : 'muted'} weight="bold">
            {copy.seasons.bonusEarned(points.bonusCount, points.bonus)}
          </AppText>
        </Card>
      </FadeIn>

      <View style={styles.section}>
        <SectionLabel>{copy.seasons.trackTitle}</SectionLabel>
        <Track tier={tier.tier} colors={colors} />
      </View>

      <Card style={styles.card}>
        <AppText weight="extrabold">{copy.seasons.earnTitle}</AppText>
        {copy.seasons.earn.map((line) => (
          <View key={line} style={styles.row}>
            <Icon name="add-circle" tint={color.accent} small />
            <AppText variant="small" style={styles.flex}>
              {line}
            </AppText>
          </View>
        ))}
        <View style={styles.row}>
          <Icon name="star" tint={color.gold} small />
          <AppText variant="small" weight="bold" style={styles.flex}>
            {theme.bonus}
          </AppText>
        </View>
        <AppText variant="caption" tone="muted">
          {copy.seasons.earnNote}
        </AppText>
      </Card>

      <View style={styles.section} testID="season-shelf">
        <SectionLabel>{copy.seasons.shelfTitle}</SectionLabel>
        {trophies.length === 0 ? (
          <Card style={styles.card}>
            <View style={styles.row}>
              <View style={[styles.dot, styles.dotLocked]}>
                <Icon name="trophy" tint={color.textMuted} small />
              </View>
              <AppText variant="small" tone="muted" style={styles.flex}>
                {copy.seasons.shelfEmpty}
              </AppText>
            </View>
          </Card>
        ) : (
          <View style={styles.shelf}>
            {trophies.map((h) => (
              <View key={h.season.number} style={styles.shelfItem} accessible accessibilityLabel={copy.seasons.pastSeason(h.season.number, copy.seasons.themes[h.season.theme].name, h.tier)}>
                <LinearGradient colors={TROPHY_COLORS[h.trophy!]} style={styles.shelfTrophy}>
                  <Icon name="trophy" tint={color.onPrimary} />
                </LinearGradient>
                <AppText variant="caption" weight="extrabold" align="center">
                  {copy.seasons.number(h.season.number)}
                </AppText>
                <AppText variant="caption" tone="muted" align="center">
                  {copy.seasons.trophies[h.trophy!]}
                </AppText>
              </View>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

/** The tier in a big glowing circle that breathes. */
export function TierEmblem({ tier, small = false }: { tier: number; small?: boolean }) {
  const reduceMotion = useReduceMotion();
  const [glow] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion || tier === 0) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: size.seasonPulse, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow, reduceMotion, tier]);
  const trophy = trophyFor(tier);
  return (
    <View style={small ? styles.emblemSmall : styles.emblem} accessible accessibilityLabel={copy.seasons.tierOf(tier, TIER_COUNT)}>
      <Animated.View style={[small ? styles.emblemRingSmall : styles.emblemRing, { transform: [{ scale: glow }] }]} />
      <View style={small ? styles.emblemCoreSmall : styles.emblemCore}>
        {small ? null : <Icon name={trophy ? 'trophy' : 'shield'} tint={color.onPrimary} small />}
        <AppText variant={small ? 'bodyLarge' : 'headline'} weight="extrabold" tone="onPrimary" testID={small ? undefined : 'season-tier'}>
          {String(tier)}
        </AppText>
      </View>
    </View>
  );
}

function TierBar({ progress, onColor = true }: { progress: number; onColor?: boolean }) {
  const reduceMotion = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(reduceMotion ? progress : 0));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(progress);
      return;
    }
    Animated.timing(fill, { toValue: progress, duration: duration.countUp, delay: duration.fast, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [fill, progress, reduceMotion]);
  return (
    <View style={[styles.bar, onColor ? styles.barOnColor : styles.barOnDark]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
      <Animated.View style={[styles.barFill, onColor ? styles.barFillOnColor : styles.barFillOnDark, { transform: [{ scaleX: fill }] }]} />
    </View>
  );
}

function Track({ tier, colors }: { tier: number; colors: readonly [string, string] }) {
  const rows: number[][] = [];
  for (let t = 1; t <= TIER_COUNT; t += PER_ROW) rows.push(Array.from({ length: PER_ROW }, (_, i) => t + i).filter((n) => n <= TIER_COUNT));
  return (
    <Card style={styles.card} testID="season-track">
      {rows.map((row) => (
        <View key={row[0]} style={styles.trackRow}>
          {row.map((t) => (
            <FadeIn key={t} delayMs={t * STAGGER_MS} style={styles.trackCell}>
              <Sticker tier={t} state={t <= tier ? 'on' : t === tier + 1 ? 'next' : 'off'} colors={colors} />
            </FadeIn>
          ))}
        </View>
      ))}
      {tier < TIER_COUNT ? (
        <AppText variant="small" weight="bold" tone="gold" align="center">
          {copy.seasons.nextReward(copy.seasons.stickers[tier] ?? '', tier + 1)}
        </AppText>
      ) : null}
    </Card>
  );
}

function Sticker({ tier, state, colors }: { tier: number; state: 'on' | 'next' | 'off'; colors: readonly [string, string] }) {
  const reduceMotion = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(1));
  const trophy = trophyFor(tier);
  const isTrophy = (TROPHY_TIERS as readonly number[]).includes(tier);
  useEffect(() => {
    if (reduceMotion || state !== 'next') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: size.seasonPulse, duration: duration.slow, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: duration.slow, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion, state]);
  const name = copy.seasons.stickers[tier - 1] ?? '';
  const label = `${copy.seasons.tier(tier)}, ${name}${state === 'on' ? `, ${copy.seasons.reached}` : `, ${copy.seasons.at(tier * POINTS_PER_TIER)}`}`;
  return (
    <Pressable
      accessibilityRole="image"
      accessibilityLabel={label}
      testID={`season-sticker-${tier}-${state}`}
      onPress={() => {
        playHaptic('tick');
        if (state === 'on') playSound('quest');
      }}
      style={styles.sticker}
    >
      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        {state === 'on' ? (
          <LinearGradient colors={isTrophy && trophy ? TROPHY_COLORS[trophy] : colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.stickerDot, isTrophy ? styles.stickerTrophy : null]}>
            <Icon name={STICKER_ICON[tier - 1] ?? 'star'} tint={color.onPrimary} />
          </LinearGradient>
        ) : (
          <View style={[styles.stickerDot, styles.stickerLocked, state === 'next' ? styles.stickerNext : null, isTrophy ? styles.stickerTrophyLocked : null]}>
            <Icon name={state === 'next' ? (STICKER_ICON[tier - 1] ?? 'star') : 'lock-closed'} tint={state === 'next' ? color.gold : color.textMuted} small={state !== 'next'} />
          </View>
        )}
      </Animated.View>
      <AppText variant="caption" weight="extrabold" tone={state === 'on' ? 'default' : state === 'next' ? 'gold' : 'muted'} align="center" numberOfLines={1}>
        {isTrophy ? name.split(' ')[0] : String(tier)}
      </AppText>
    </Pressable>
  );
}

/** Home's card: the season, the tier and the bar to the next one. */
export function SeasonHomeCard({ now, toGo }: { now: SeasonNow; toGo: number }) {
  const { season, tier, points } = now;
  return (
    <Pressable
      testID="season-home"
      accessibilityRole="button"
      onPress={() => {
        playHaptic('select');
        playSound('open');
        router.push('/season');
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <LinearGradient colors={THEME_COLORS[season.theme]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.homeCard}>
        <TierEmblem tier={tier.tier} small />
        <View style={styles.homeText}>
          <View style={styles.homeHead}>
            <AppText weight="extrabold" tone="onPrimary">
              {copy.seasons.themes[season.theme].name}
            </AppText>
            <AppText variant="caption" weight="extrabold" tone="onPrimary">
              {copy.seasons.daysToGo(toGo)}
            </AppText>
          </View>
          <TierBar progress={tier.progress} />
          <AppText variant="small" weight="bold" tone="onPrimary" numberOfLines={1}>
            {tier.tier >= TIER_COUNT
              ? copy.seasons.ranks.champion
              : tier.tier === 0 && points.total === 0
                ? copy.seasons.notStarted
                : copy.seasons.toNext(tier.forNext - tier.intoTier, tier.tier + 1)}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.onPrimary} />
      </LinearGradient>
    </Pressable>
  );
}

/** Progress's way in: the season and the trophies won. */
export function SeasonEntry({ now, trophies }: { now: SeasonNow; trophies: number }) {
  return (
    <Pressable
      testID="season-entry"
      accessibilityRole="button"
      onPress={() => {
        playHaptic('select');
        router.push('/season');
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <Card style={styles.entry}>
        <LinearGradient colors={THEME_COLORS[now.season.theme]} style={styles.dot}>
          <Icon name={THEME_ICON[now.season.theme]} tint={color.onPrimary} small />
        </LinearGradient>
        <View style={styles.flex}>
          <AppText weight="extrabold">{copy.seasons.cardTitle(now.season.number, copy.seasons.themes[now.season.theme].name)}</AppText>
          <AppText variant="small" tone="muted">
            {`${copy.seasons.tierOf(now.tier.tier, TIER_COUNT)}${trophies > 0 ? `, ${copy.seasons.trophyCount(trophies)}` : ''}`}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.accent} />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginVertical: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  emblem: { width: size.seasonEmblem, height: size.seasonEmblem, alignItems: 'center', justifyContent: 'center' },
  emblemRing: {
    position: 'absolute',
    width: size.seasonEmblem,
    height: size.seasonEmblem,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth * 2,
    borderColor: color.onPrimary,
    backgroundColor: color.onPrimarySoft,
  },
  emblemCore: {
    width: size.seasonEmblem * 0.78,
    height: size.seasonEmblem * 0.78,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemSmall: { width: size.wrappedOrb * 1.5, height: size.wrappedOrb * 1.5, alignItems: 'center', justifyContent: 'center' },
  emblemRingSmall: {
    position: 'absolute',
    width: size.wrappedOrb * 1.5,
    height: size.wrappedOrb * 1.5,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.onPrimary,
  },
  emblemCoreSmall: {
    width: size.wrappedOrb * 1.2,
    height: size.wrappedOrb * 1.2,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { height: size.seasonBar, borderRadius: radius.pill, overflow: 'hidden' },
  barOnColor: { backgroundColor: color.onPrimarySoft },
  barOnDark: { backgroundColor: color.ringTrack },
  barFill: { height: '100%', width: '100%', borderRadius: radius.pill, transformOrigin: 'left' },
  barFillOnColor: { backgroundColor: color.onPrimary },
  barFillOnDark: { backgroundColor: color.gold },
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: size.seasonDot, height: size.seasonDot, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dotLocked: { backgroundColor: color.surfaceRaised },
  section: { gap: spacing.sm },
  trackRow: { flexDirection: 'row', justifyContent: 'space-between' },
  trackCell: { flex: 1 },
  sticker: { alignItems: 'center', gap: spacing.xxs, paddingVertical: spacing.xs },
  stickerDot: { width: size.seasonSticker, height: size.seasonSticker, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stickerTrophy: { borderWidth: size.borderWidth * 2, borderColor: color.gold },
  stickerLocked: { backgroundColor: color.surfaceRaised, borderWidth: size.borderWidth, borderColor: color.border },
  stickerNext: { borderColor: color.gold, backgroundColor: color.goldSoft },
  stickerTrophyLocked: { borderStyle: 'dashed', borderWidth: size.borderWidth * 2 },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  shelfItem: { alignItems: 'center', gap: spacing.xxs, width: size.seasonSticker * 1.4 },
  shelfTrophy: { width: size.seasonSticker, height: size.seasonSticker, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  homeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.md },
  homeText: { flex: 1, gap: spacing.xs },
  homeHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing.sm },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
