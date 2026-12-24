// Rewards: everything earned, on one page. Today's gift, the level, this season
// as one bar with its three trophies, the food cards from the gifts, the badges
// and the trophies kept from other seasons. All of it only ever comes from doing
// things (never from eating less), and nothing here is ever taken back.

import { Redirect, router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { badgesFor, badgeStats } from '@core/badges.ts';
import { toAppDay } from '@core/days.ts';
import { type CardKey, CARDS_PER_ROW, collection } from '@core/foodCards.ts';
import { allXp, levelFor } from '@core/levels.ts';
import { MILESTONE_KEYS } from '@core/milestones.ts';
import { daysToGo, nextTrophy, TROPHIES, type TrophyRank } from '@core/seasons.ts';

import { track } from '@/analytics/index.ts';
import { keptBadgesStore } from '@/badges/badgeState.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { LevelBadge } from '@/components/LevelBadge.tsx';
import { FoldRow } from '@/components/LinkRow.tsx';
import { Plate } from '@/components/Material.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { copy, levelName } from '@/copy/en-US.ts';
import { useFirstWeek } from '@/firstWeek/firstWeek.ts';
import { type HomeDataState, useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';
import { useGift } from '@/rewards/useGift.ts';
import { BadgeGrid } from '@/screens/progress/BadgeGrid.tsx';
import { seasonHistory, type SeasonNow, seasonNow } from '@/seasons/seasonState.ts';
import { useStore } from '@/state/store.ts';
import { THEME_UNLOCK_LEVEL } from '@/theme/look.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size, spacing, type ThemeName, wornLook } from '@/theme/tokens.ts';

import { FoodCard, SmallFoodCard } from './FoodCard.tsx';
import { GiftCard } from './GiftCard.tsx';
import { GiftMomentHost } from './GiftMoment.tsx';

const MINUTE_MS = 60_000;
/** Rows of cards before "See all". */
const ROWS_SHOWN = 2;

const TROPHY_TINT: Record<TrophyRank, string> = colorMap(() => ({
  bronze: gradient.badgeTiers[0],
  silver: gradient.badgeTiers[1],
  gold: gradient.badgeTiers[2],
}));

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** The next look a level opens, if there's one to come. */
function lookToCome(level: number): { theme: ThemeName; at: number } | null {
  const next = (Object.entries(THEME_UNLOCK_LEVEL) as [ThemeName, number][]).filter(([, at]) => at > level).sort((a, b) => a[1] - b[1])[0];
  return next ? { theme: next[0], at: next[1] } : null;
}

export function RewardsScreen() {
  const profile = useProfile();
  // Asks for the numbers when this page is the first one opened.
  const data = useHomeData();
  const waiting = useWaitingForHome();
  if (!profile) return <Redirect href="/" />;
  if (waiting) return <HoldingScreen title={copy.rewards.title} />;
  return <Rewards profile={profile} data={data} />;
}

function Rewards({ profile, data }: { profile: Profile; data: HomeDataState }) {
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const kept = useStore(keptBadgesStore);
  const numbersOff = useNumbersOff();
  const now = toAppDay(nowMs, timeZone);
  const { open } = useFirstWeek(now.date);
  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const giftsOpen = open.has('quests');
  const seasonOpen = open.has('wrapped');
  const gift = useGift({ profile, merged, state, now, timeZone, on: giftsOpen && data.server !== null });
  const season = seasonNow(now.date, merged, state, timeZone);
  const trophies = seasonHistory(now.date, merged, state, timeZone).filter((h) => h.trophy !== null);

  useEffect(() => {
    track('season_viewed', { season: season.season.number, tier: season.tier.tier });
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const level = levelFor(allXp(merged));
  const look = lookToCome(level.level);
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
  const earned = MILESTONE_KEYS.filter((k) => merged.milestonesShown.has(k));

  return (
    <View style={styles.root}>
      <Screen back={leave} leaveID="rewards-back" pageName={copy.rewards.title}>
        <ScreenHeader title={copy.rewards.title} />

        {gift.view ? (
          <FadeIn>
            <GiftCard now={gift} numbersOff={numbersOff} />
          </FadeIn>
        ) : null}

        <Card style={styles.card}>
          <View style={styles.row} testID="rewards-level">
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
          {look ? (
            <AppText variant="small" tone="secondary" testID="rewards-next-look">
              {copy.rewards.nextLook(look.at, copy.settings.lookThemes[wornLook()][look.theme])}
            </AppText>
          ) : null}
        </Card>

        {seasonOpen ? <SeasonCard now={season} toGo={daysToGo(season.season, now.date)} /> : null}

        {giftsOpen ? <Cards {...collection(gift.set, gift.record.opened)} /> : null}

        <Section title={copy.badges.title}>
          <Card style={styles.card}>
            <BadgeGrid badges={badges} />
          </Card>
        </Section>

        {trophies.length > 0 ? (
          <Section title={copy.rewards.season.shelfTitle} testID="rewards-shelf">
            <View style={styles.shelf}>
              {trophies.map((h) => (
                <View key={h.season.number} style={styles.shelfItem} accessible accessibilityLabel={`${copy.seasons.number(h.season.number)}, ${copy.seasons.trophies[h.trophy!]}`}>
                  <Trophy rank={h.trophy!} won />
                  <AppText variant="caption" weight="semibold" align="center">
                    {copy.seasons.number(h.season.number)}
                  </AppText>
                  <AppText variant="caption" tone="secondary" align="center">
                    {copy.seasons.trophies[h.trophy!]}
                  </AppText>
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        {earned.length > 0 ? (
          <Section title={copy.progress.milestonesTitle}>
            <View style={styles.milestones}>
              {earned.map((key) => (
                <View key={key} style={styles.milestone} testID={`earned-${key}`}>
                  <Icon name="medal" tint={color.gold} small />
                  <AppText variant="small" weight="semibold">
                    {copy.milestones[key].title}
                  </AppText>
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        <FoldRow testID="xp-how" icon="help-circle-outline" title={copy.levels.howTitle}>
          <Card style={styles.how} testID="xp-how-list">
            {copy.levels.how.map((line) => (
              <AppText key={line} variant="small" tone="secondary">
                {line}
              </AppText>
            ))}
            {seasonOpen ? <AppText variant="small">{copy.rewards.season.note}</AppText> : null}
          </Card>
        </FoldRow>
      </Screen>
      <GiftMomentHost set={gift.set} onRewards />
    </View>
  );
}

function Trophy({ rank, won }: { rank: TrophyRank; won: boolean }) {
  return (
    <View style={[styles.trophy, won ? { backgroundColor: TROPHY_TINT[rank] } : styles.trophyToCome]}>
      <Icon name={won ? 'trophy' : 'trophy-outline'} tint={won ? color.onPrimary : color.textMuted} />
    </View>
  );
}

/** Four weeks as one bar, with a trophy at each third of it. */
function SeasonCard({ now, toGo }: { now: SeasonNow; toGo: number }) {
  const { season, points } = now;
  const t = copy.rewards.season;
  const next = nextTrophy(points.total);
  const theme = copy.seasons.themes[season.theme];
  const last = TROPHIES[TROPHIES.length - 1].points;
  const full = Math.min(1, points.total / last);
  return (
    <Card style={styles.card} testID="rewards-season">
      <View style={styles.seasonHead}>
        <AppText variant="bodyLarge" weight="semibold" style={styles.flex}>
          {copy.seasons.cardTitle(season.number, theme.name)}
        </AppText>
        <AppText variant="small" weight="semibold" tone="secondary" testID="season-days">
          {copy.seasons.daysToGo(toGo)}
        </AppText>
      </View>
      <View style={styles.seasonBar} accessibilityRole="progressbar" accessibilityLabel={t.points(points.total)} accessibilityValue={{ min: 0, max: last, now: Math.min(last, points.total) }}>
        <View style={[styles.seasonFill, { width: `${Math.round(full * 100)}%` }]}>
          <Plate cut={2} />
        </View>
      </View>
      <View style={styles.trophies}>
        {TROPHIES.map((tr) => {
          const won = points.total >= tr.points;
          return (
            <View key={tr.rank} style={styles.trophyCell} accessible accessibilityLabel={t.trophyAt(copy.seasons.trophies[tr.rank], tr.points, won)} testID={`season-trophy-${tr.rank}-${won ? 'won' : 'next'}`}>
              <View style={styles.trophyStack}>
                <Trophy rank={tr.rank} won={won} />
                <AppText variant="caption" weight="semibold" tone={won ? 'gold' : 'muted'} align="center">
                  {copy.badges.tiers[TROPHIES.indexOf(tr)]}
                </AppText>
              </View>
            </View>
          );
        })}
      </View>
      <AppText weight="semibold" testID="season-next">
        {next === null ? t.allWon : points.total === 0 ? t.start : t.toTrophy(next.points - points.total, copy.seasons.trophies[next.rank])}
      </AppText>
      <AppText variant="small" tone="secondary" testID="season-bonus">
        {`${t.extra}: ${theme.bonus}`}
      </AppText>
    </Card>
  );
}

function Cards({ held, total }: { held: CardKey[]; total: number }) {
  const [all, setAll] = useState(false);
  const [reading, setReading] = useState<CardKey | null>(null);
  const t = copy.rewards.cards;
  // Found ones first, newest first, then the empty frames.
  const cells: (CardKey | null)[] = [...held, ...Array.from({ length: total - held.length }, () => null)];
  const rows: (CardKey | null)[][] = [];
  for (let i = 0; i < cells.length; i += CARDS_PER_ROW) rows.push(cells.slice(i, i + CARDS_PER_ROW));
  const shown = all ? rows : rows.slice(0, ROWS_SHOWN);
  return (
    <Section title={t.title} testID="rewards-cards">
      <Card style={styles.card}>
        <View style={styles.seasonHead}>
          <AppText variant="small" tone="secondary" style={styles.flex}>
            {held.length === 0 ? t.empty : t.hint}
          </AppText>
          <AppText variant="small" weight="semibold" tone="gold" testID="rewards-cards-count">
            {t.count(held.length, total)}
          </AppText>
        </View>
        {shown.map((row, r) => (
          <Fragment key={r}>
            <View style={styles.cardRow}>
              {row.map((card, i) => (
                <SmallFoodCard
                  key={card ?? `none-${i}`}
                  card={card}
                  onOpen={(k) => {
                    playHaptic('select');
                    setReading(k === reading ? null : k);
                  }}
                />
              ))}
              {/* A last row that isn't full keeps its cards the same size. */}
              {Array.from({ length: CARDS_PER_ROW - row.length }, (_, i) => (
                <View key={`room-${i}`} style={styles.flex} />
              ))}
            </View>
            {/* It opens right under its own row, so it's in view wherever they are in the list. */}
            {reading && row.includes(reading) ? (
              <Pressable testID="food-card-close" accessibilityRole="button" accessibilityLabel={copy.nav.close} onPress={() => setReading(null)} style={styles.reading}>
                <FadeIn key={reading}>
                  <FoodCard card={reading} testID="food-card-open" />
                </FadeIn>
              </Pressable>
            ) : null}
          </Fragment>
        ))}
        {rows.length > ROWS_SHOWN ? <TextLink testID="rewards-cards-all" label={all ? t.less : t.seeAll(total)} onPress={() => setAll(!all)} /> : null}
      </Card>
    </Section>
  );
}

const styles = sheet(() => ({
  root: { flex: 1 },
  flex: { flex: 1 },
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  seasonHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  seasonBar: { height: size.seasonBar, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden' },
  seasonFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  trophies: { flexDirection: 'row' },
  trophyCell: { flex: 1, alignItems: 'flex-end' },
  trophyStack: { alignItems: 'center', gap: spacing.xxs },
  trophy: { width: size.trophyDot, height: size.trophyDot, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  trophyToCome: { borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surfaceRaised },
  cardRow: { flexDirection: 'row', gap: spacing.sm },
  reading: { alignItems: 'center', paddingVertical: spacing.sm },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  shelfItem: { alignItems: 'center', gap: spacing.xxs, width: size.shelfItem },
  milestones: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  milestone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: size.hairline,
    borderColor: color.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  how: { gap: spacing.sm },
}));
