// What I've learned (Stage 21). A meter of how well the app knows you, filling
// with every meal logged, then what it noticed: your go-to proteins, your kind
// of food, your favorites, your rhythm, where your protein comes from, how you
// move and your signature dish. New ones wear a "New" badge the first time.
// A switch turns learning off (suggestions stop leaning on it).

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { LEARN_MIN_MEALS, type Taste } from '@core/taste.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { markInsightsSeen, setLearning, useTaste } from '@/learn/taste.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** "a, b and c". */
function names(list: readonly string[]): string {
  if (list.length <= 1) return list.join('');
  return list.slice(0, -1).join(copy.learned.comma) + copy.learned.and + list[list.length - 1];
}

export interface Insight {
  key: string;
  icon: IconName;
  title: string;
  text: string;
  tip?: string;
}

/** Every insight, in order, with the words for each (also used by Home's card). */
export function insightsFor(t: Taste): Insight[] {
  const out: Insight[] = [];
  if (t.proteins.length) {
    out.push({ key: t.proteins.map((p) => `protein:${p.key}`).join(','), icon: 'barbell', title: copy.learned.proteinsTitle, text: copy.learned.proteins(names(t.proteins.map((p) => copy.learned.proteinName(p.key)))) });
  }
  if (t.styles.length) {
    out.push({ key: t.styles.map((s) => `style:${s.key}`).join(','), icon: 'restaurant', title: copy.learned.stylesTitle, text: copy.learned.styles(names(t.styles.map((s) => copy.learned.styleName(s.key)))) });
  }
  if (t.favorites.length) {
    out.push({ key: t.favorites.map((f) => `favorite:${f.name.toLowerCase()}`).join(','), icon: 'heart', title: copy.learned.favoritesTitle, text: t.favorites.map((f) => copy.learned.favorite(f.name, f.count)).join('\n') });
  }
  if (t.firstMealAt !== null) out.push({ key: 'times', icon: 'time', title: copy.learned.timesTitle, text: copy.learned.times(t.firstMealAt, t.lastMealAt) });
  if (t.proteinPeak) {
    out.push({
      key: `peak:${t.proteinPeak.part}`,
      icon: 'pie-chart',
      title: copy.learned.peakTitle,
      text: copy.learned.peak(t.proteinPeak.part, Math.round(t.proteinPeak.share * 100)),
      tip: copy.learned.peakTip(t.proteinPeak.part),
    });
  }
  if (t.move) out.push({ key: `move:${t.move.activity}`, icon: 'flash', title: copy.learned.moveTitle, text: copy.learned.move(copy.workout.activities[t.move.activity].toLowerCase(), t.move.minutes) });
  if (t.topCooked) out.push({ key: `cooked:${t.topCooked.name.toLowerCase()}`, icon: 'flame', title: copy.learned.cookedTitle, text: copy.learned.cooked(t.topCooked.name, t.topCooked.cooks) });
  return out;
}

/** An insight is new when any of its keys hasn't been seen. */
export function isNew(insight: Insight, unseen: readonly string[]): boolean {
  return insight.key.split(',').some((k) => unseen.includes(k));
}

export function LearnedScreen() {
  const { taste, on, unseen, loaded } = useTaste();
  // The "New" badges stay for this visit; everything counts as seen from now.
  const [newOnes, setNewOnes] = useState<readonly string[] | null>(null);
  if (loaded && newOnes === null) setNewOnes(unseen);
  const newKey = (newOnes ?? []).join('|');
  useEffect(() => {
    if (newKey) void markInsightsSeen(newKey.split('|'));
  }, [newKey]);

  const pct = Math.round(taste.known * 100);
  const insights = insightsFor(taste);
  const d = size.chefTimer;
  const stroke = size.chefRing;
  const r = (d - stroke) / 2;
  const circumference = 2 * Math.PI * r;

  return (
    <Screen
      glow="swap"
      footer={
        <>
          <PrimaryButton testID="learned-ideas" label={copy.cook.moreIdeas} onPress={() => router.push('/ideas')} leading={<Icon name="sparkles" tint={color.onPrimary} />} />
          <TextLink label={copy.learned.back} onPress={goBack} />
        </>
      }
    >
      <AppText variant="headline" weight="extrabold" accessibilityRole="header">
        {copy.learned.title}
      </AppText>
      <AppText tone="muted">{copy.learned.subtitle}</AppText>

      <View style={styles.meter} testID="learned-meter" accessible accessibilityLabel={`${copy.learned.knowYou}: ${copy.learned.knowYouPercent(pct)}`}>
        <View>
          <Svg width={d} height={d}>
            <Circle cx={d / 2} cy={d / 2} r={r} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
            <Circle
              cx={d / 2}
              cy={d / 2}
              r={r}
              stroke={color.swap}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={circumference * (1 - taste.known)}
              transform={`rotate(-90 ${d / 2} ${d / 2})`}
            />
          </Svg>
          <View style={styles.meterCenter} pointerEvents="none">
            <RollingNumber variant="title" weight="extrabold" value={pct} format={(n) => copy.learned.knowYouPercent(n)} testID="learned-percent" />
          </View>
        </View>
        <View style={styles.flex}>
          <AppText weight="extrabold">{copy.learned.knowYou}</AppText>
          <AppText variant="small" tone="muted">
            {taste.meals < LEARN_MIN_MEALS ? copy.learned.notYet(LEARN_MIN_MEALS - taste.meals) : copy.learned.knowYouHint(taste.meals)}
          </AppText>
        </View>
      </View>

      {!on ? (
        <AppText tone="muted" testID="learned-off">
          {copy.learned.off}
        </AppText>
      ) : null}

      <View style={styles.list}>
        {insights.map((insight) => (
          <View key={insight.key} style={styles.card} testID={`learned-${insight.key.split(':')[0]}`}>
            <LinearGradient colors={gradient.swap} style={styles.icon}>
              <Icon name={insight.icon} tint={color.onPrimary} small />
            </LinearGradient>
            <View style={styles.flex}>
              <View style={styles.titleRow}>
                <AppText weight="extrabold" style={styles.flex}>
                  {insight.title}
                </AppText>
                {isNew(insight, newOnes ?? []) ? (
                  <View style={styles.newBadge}>
                    <AppText variant="caption" weight="extrabold" tone="gold">
                      {copy.learned.newBadge}
                    </AppText>
                  </View>
                ) : null}
              </View>
              <AppText>{insight.text}</AppText>
              {insight.tip ? (
                <AppText variant="small" tone="swap" weight="bold">
                  {insight.tip}
                </AppText>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      {insights.length > 0 ? (
        <AppText variant="small" tone="muted">
          {copy.learned.usingIt}
        </AppText>
      ) : null}

      <Toggle testID="learned-switch" label={copy.learned.useSwitch} detail={copy.learned.useSwitchDetail} value={on} onChange={(v) => void setLearning(v)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  meter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.swap,
    backgroundColor: color.swapSoft,
    padding: spacing.md,
  },
  meterCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  list: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  icon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  newBadge: { borderRadius: radius.pill, backgroundColor: color.goldSoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
});
