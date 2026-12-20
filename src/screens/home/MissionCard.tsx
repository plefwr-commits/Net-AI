// Home's day mission (Stage 23). After the check-in: the kind of day picked,
// and its mission (steps, minutes moving, protein), each filling as the day
// goes (steps are tapped done; moving and protein fill themselves from what's
// logged), with tonight's lights-out time. Stage 26: with Apple Health or
// Health Connect, the steps count up live and finish themselves at the target. All three: "Mission complete!" with
// confetti. Before the check-in: "How did you sleep?" with the five moods.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Mission, MissionItem, SleepQuality } from '@core/dayCheckin.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Pulse } from '@/components/Pulse.tsx';
import { setStepsDone } from '@/checkin/dayCheckin.ts';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { MoodRow } from '@/screens/checkin/DayCheckinScreen.tsx';
import { LiveBadge } from '@/screens/health/HealthSync.tsx';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const DAY_ICONS = { full: 'flash', light: 'leaf', rest: 'bed' } as const;
const DAY_COLORS = { full: gradient.energy, light: gradient.swap, rest: gradient.protein } as const;

export function MissionCard({
  date,
  mission,
  items,
  moveMinutes,
  proteinG,
  stepsToday = null,
}: {
  date: string;
  mission: Mission;
  items: MissionItem[];
  moveMinutes: number;
  proteinG: number;
  /** Stage 26: live from the phone's health store, when connected. */
  stepsToday?: number | null;
}) {
  const complete = items.every((i) => i.done);
  const celebrated = useRef(complete);
  useEffect(() => {
    if (!complete || celebrated.current) return;
    celebrated.current = true;
    playHaptic('stepDone');
    playSound('quests');
    track('day_mission_done', { day: mission.dayType });
  }, [complete, mission.dayType]);
  // Counted steps reaching the target: a buzz and a ding, once.
  const counted = stepsToday !== null && stepsToday >= mission.steps;
  const stepsCelebrated = useRef(counted);
  useEffect(() => {
    if (!counted || stepsCelebrated.current) return;
    stepsCelebrated.current = true;
    playHaptic('stepDone');
    playSound('quest');
    track('health_steps_done', { day: mission.dayType });
  }, [counted, mission.dayType]);

  const item = (key: MissionItem['key']) => items.find((i) => i.key === key) ?? { key, done: false, progress: 0 };
  const rows: { key: MissionItem['key']; icon: IconName; title: string; detail: string }[] = [
    {
      key: 'steps',
      icon: 'walk',
      title: copy.goodMorning.steps(mission.steps),
      detail:
        stepsToday !== null
          ? counted
            ? copy.healthSync.stepsCounted
            : item('steps').done
              ? copy.goodMorning.stepsDone
              : copy.healthSync.stepsToGo(mission.steps - stepsToday)
          : item('steps').done
            ? copy.goodMorning.stepsDone
            : copy.goodMorning.stepsTap,
    },
    {
      key: 'move',
      icon: mission.moveKind === 'stretch' ? 'body' : 'flash',
      title: copy.goodMorning.move(mission.moveMinutes, mission.moveKind),
      detail: copy.goodMorning.moveProgress(Math.min(moveMinutes, mission.moveMinutes), mission.moveMinutes),
    },
    { key: 'protein', icon: 'barbell', title: copy.goodMorning.protein(mission.proteinG), detail: copy.goodMorning.proteinProgress(Math.min(proteinG, mission.proteinG), mission.proteinG) },
  ];

  return (
    <View style={[styles.card, complete && styles.cardDone]} testID="mission-card">
      {complete ? <Confetti /> : null}
      <View style={styles.head}>
        <LinearGradient colors={DAY_COLORS[mission.dayType]} style={styles.badge}>
          <Icon name={DAY_ICONS[mission.dayType]} tint={color.onPrimary} small />
        </LinearGradient>
        <AppText weight="semibold" style={styles.flex} testID="mission-title">
          {complete ? copy.goodMorning.missionComplete : copy.goodMorning.missionTitle(copy.goodMorning.days[mission.dayType].name)}
        </AppText>
        <AppText variant="small" weight="semibold" tone={complete ? 'gold' : 'muted'}>
          {copy.goodMorning.stepOf(items.filter((i) => i.done).length, items.length)}
        </AppText>
      </View>
      {complete ? (
        <AppText tone="gold" weight="semibold">
          {copy.goodMorning.missionCompleteLine}
        </AppText>
      ) : null}
      {rows.map((row) => {
        const it = item(row.key);
        const content = (
          <>
            <View style={[styles.check, it.done && styles.checkOn]}>
              <Icon name={it.done ? 'checkmark' : row.icon} tint={it.done ? color.onPrimary : color.textMuted} small />
            </View>
            <View style={styles.flex}>
              {row.key === 'steps' && stepsToday !== null ? (
                <View style={styles.liveRow}>
                  <Pulse beat={stepsToday}>
                    <RollingNumber weight="semibold" value={stepsToday} from={0} format={(n) => copy.healthSync.stepsOf(n, mission.steps)} testID="mission-steps-live" />
                  </Pulse>
                  <LiveBadge testID="mission-steps-badge" />
                </View>
              ) : (
                <AppText weight="semibold">{row.title}</AppText>
              )}
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${Math.round(it.progress * 100)}%` }, it.done && styles.barDone]} />
              </View>
              <AppText variant="caption" tone={it.done ? 'gold' : 'muted'} weight="semibold">
                {row.detail}
              </AppText>
            </View>
          </>
        );
        return row.key === 'steps' ? (
          <Pressable
            key={row.key}
            testID="mission-steps"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: it.done }}
            aria-checked={it.done}
            onPress={() => {
              playHaptic(it.done ? 'tick' : 'stepDone');
              void setStepsDone(date, !it.done);
            }}
            style={({ pressed }) => [styles.row, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            {content}
          </Pressable>
        ) : (
          <View key={row.key} style={styles.row} testID={`mission-${row.key}`}>
            {content}
          </View>
        );
      })}
      <View style={styles.bedtime}>
        <Icon name="moon" tint={color.gold} small />
        <AppText variant="small" weight="semibold" tone="gold">
          {copy.goodMorning.bedtime(mission.bedtimeMinutes)}
        </AppText>
      </View>
    </View>
  );
}

export function CheckinPromptCard() {
  return (
    <View style={styles.card} testID="checkin-prompt">
      <AppText weight="semibold">{copy.goodMorning.promptTitle}</AppText>
      <AppText variant="small" tone="secondary">
        {copy.goodMorning.promptLine}
      </AppText>
      <MoodRow
        quality={null}
        onPick={(q: SleepQuality) => {
          playHaptic('tick');
          router.push({ pathname: '/checkin', params: { quality: String(q) } });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  cardDone: { borderColor: color.gold, backgroundColor: color.goldSoft },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { width: size.chefCheck, height: size.chefCheck, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin },
  check: {
    width: size.chefCheck,
    height: size.chefCheck,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: color.gold, borderColor: color.gold },
  bar: { height: size.chefBar / 2, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden', marginVertical: spacing.xxs },
  barFill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
  barDone: { backgroundColor: color.gold },
  bedtime: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
});
