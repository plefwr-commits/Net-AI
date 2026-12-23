// Home's day mission (Stage 23). After the check-in: the kind of day picked,
// and its mission (steps, minutes moving, protein), each filling as the day
// goes (steps are tapped done; moving and protein fill themselves from what's
// logged), with tonight's lights-out time. Stage 26: with Apple Health or
// Health Connect, the steps count up live and finish themselves at the target. All three: "Mission complete!" with
// confetti. Before the check-in: "How did you sleep?" with the five moods.

import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';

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
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const DAY_ICONS = { full: 'flash-outline', light: 'leaf-outline', rest: 'bed-outline' } as const;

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
      icon: 'walk-outline',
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
      icon: mission.moveKind === 'stretch' ? 'body-outline' : 'flash-outline',
      title: copy.goodMorning.move(mission.moveMinutes, mission.moveKind),
      detail: copy.goodMorning.moveProgress(Math.min(moveMinutes, mission.moveMinutes), mission.moveMinutes),
    },
    { key: 'protein', icon: 'barbell-outline', title: copy.goodMorning.protein(mission.proteinG), detail: copy.goodMorning.proteinProgress(Math.min(proteinG, mission.proteinG), mission.proteinG) },
  ];

  return (
    <View style={[styles.card, complete && styles.cardDone]} testID="mission-card">
      {complete ? <Confetti /> : null}
      <View style={styles.head}>
        <View style={styles.badge}>
          <Icon name={DAY_ICONS[mission.dayType]} tint={complete ? color.accent : color.textSecondary} small />
        </View>
        <AppText weight="semibold" style={styles.flex} testID="mission-title">
          {complete ? copy.goodMorning.missionComplete : copy.goodMorning.missionTitle(copy.goodMorning.days[mission.dayType].name)}
        </AppText>
        <AppText variant="small" weight="semibold" tone={complete ? 'accent' : 'secondary'}>
          {copy.goodMorning.stepOf(items.filter((i) => i.done).length, items.length)}
        </AppText>
      </View>
      {complete ? (
        <AppText variant="small" tone="accent">
          {copy.goodMorning.missionCompleteLine}
        </AppText>
      ) : null}
      {rows.map((row) => {
        const it = item(row.key);
        const content = (
          <>
            <View style={[styles.check, it.done && styles.checkOn]}>
              <Icon name={it.done ? 'checkmark' : row.icon} tint={it.done ? color.onPrimary : color.textSecondary} small />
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
              <AppText variant="caption" tone={it.done ? 'accent' : 'muted'}>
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
        <Icon name="moon-outline" tint={color.textSecondary} small />
        <AppText variant="small" tone="secondary">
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

const styles = sheet(() => ({
  flex: { flex: 1 },
  card: {
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.lg + spacing.xs,
    overflow: 'hidden',
  },
  cardDone: { borderColor: color.borderStrong, backgroundColor: color.surfaceRaised },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { width: size.chefCheck, height: size.chefCheck, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceRaised },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin },
  check: {
    width: size.chefCheck,
    height: size.chefCheck,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: color.accent },
  bar: { height: size.chefBar / 2, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden', marginVertical: spacing.xxs },
  barFill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accentDeep },
  barDone: { backgroundColor: color.accent },
  bedtime: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
}));
