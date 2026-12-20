// Workout ideas (Stage 20). Pick a time, a place and a focus (and, if you like,
// a word on equipment or a sore knee): ready-made workouts match at once, and
// "Make me a workout" has the AI build three just for you (one AI action).
// Every card shows its moves; "Start it" opens the player.

import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  pickWorkouts,
  WORKOUT_FOCUSES,
  WORKOUT_LENGTHS,
  WORKOUT_PLACES,
  type WorkoutFocus,
  type WorkoutIdea,
  type WorkoutPlace,
} from '@core/workoutIdeas.ts';
import type { WorkoutActivity } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
import { useSession } from '@/auth/session.ts';
import { useTaste } from '@/learn/taste.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useProfile } from '@/profile/profile.ts';
import { CookItButton } from '@/screens/cook/CookItButton.tsx';
import { color, fontSize, radius, size, spacing } from '@/theme/tokens.ts';
import { requestWorkoutIdeas } from '@/workouts/workoutIdeasApi.ts';
import { startWorkout } from '@/workouts/workoutSession.ts';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import type { AiLimitScope } from '@core/aiLimits.ts';

type Made = { kind: 'idle' } | { kind: 'busy' } | { kind: 'ok'; workouts: WorkoutIdea[] } | { kind: 'limit'; guest: boolean; scope: AiLimitScope } | { kind: 'fallback' };

const PREVIEW_MOVES = 4;

const OUTSIDE = new Set<WorkoutActivity>(['run', 'walk', 'hike', 'bike']);
const FOCUS_FOR: Record<WorkoutActivity, WorkoutFocus> = {
  walk: 'cardio', run: 'cardio', bike: 'cardio', swim: 'cardio', hike: 'cardio', dance: 'cardio', sports: 'cardio',
  strength: 'strength', yoga: 'mobility', hiit: 'full', other: 'full',
};
const nearestLength = (m: number) => [...WORKOUT_LENGTHS].sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function WorkoutIdeasScreen() {
  const profile = useProfile();
  const session = useSession();
  // Stage 21: start from how they usually move.
  const { taste, on } = useTaste();
  const usual = on ? taste.move : null;
  const [minutes, setMinutes] = useState<number>(() => (usual ? nearestLength(usual.minutes) : 20));
  const [place, setPlace] = useState<WorkoutPlace>(() => (usual && OUTSIDE.has(usual.activity) ? 'outside' : 'home'));
  const [focus, setFocus] = useState<WorkoutFocus>(() => (usual ? FOCUS_FOR[usual.activity] : 'full'));
  const [note, setNote] = useState('');
  const [made, setMade] = useState<Made>({ kind: 'idle' });
  const gentle = profile?.pregnantOrBreastfeeding === true;
  const ready = pickWorkouts({ minutes, place, focus, gentle });

  async function make() {
    playHaptic('tick');
    setMade({ kind: 'busy' });
    const ask = { minutes, place, focus, note: note.trim() || null };
    const result = await requestWorkoutIdeas(ask);
    if (result.status === 'ok') {
      playHaptic('stepDone');
      track('workout_ideas_made', { minutes, place, focus });
      setMade({ kind: 'ok', workouts: result.workouts });
    } else if (result.status === 'limit') {
      setMade({ kind: 'limit', guest: session.status === 'ready' && session.isGuest, scope: result.scope });
    } else {
      setMade({ kind: 'fallback' });
    }
  }

  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            testID="workout-ideas-make"
            label={copy.workoutIdeas.make}
            busy={made.kind === 'busy'}
            busyLabel={copy.workoutIdeas.making}
            onPress={() => void make()}
            leading={<Icon name="sparkles" tint={color.onPrimary} />}
          />
          <TextLink label={copy.workoutIdeas.back} onPress={goBack} />
        </>
      }
    >
      <AppText variant="headline" weight="bold" accessibilityRole="header">
        {copy.workoutIdeas.title}
      </AppText>
      <AppText tone="secondary">{copy.workoutIdeas.subtitle}</AppText>

      <View style={styles.pick}>
        <SectionLabel>{copy.workoutIdeas.time}</SectionLabel>
        <Segmented
          testID="workout-ideas-time"
          options={WORKOUT_LENGTHS.map((m) => ({ value: String(m), label: copy.workoutIdeas.minutes(m) }))}
          value={String(minutes)}
          onChange={(v) => setMinutes(Number(v))}
        />
        <SectionLabel>{copy.workoutIdeas.place}</SectionLabel>
        <Segmented
          testID="workout-ideas-place"
          options={WORKOUT_PLACES.map((p) => ({ value: p, label: copy.workoutIdeas.places[p] }))}
          value={place}
          onChange={setPlace}
        />
        <SectionLabel>{copy.workoutIdeas.focus}</SectionLabel>
        <Segmented
          testID="workout-ideas-focus"
          columns={2}
          options={WORKOUT_FOCUSES.map((f) => ({ value: f, label: copy.workoutIdeas.focuses[f] }))}
          value={focus}
          onChange={setFocus}
        />
        <TextInput
          testID="workout-ideas-note"
          value={note}
          onChangeText={setNote}
          placeholder={copy.workoutIdeas.notePlaceholder}
          placeholderTextColor={color.textMuted}
          selectionColor={color.accent}
          cursorColor={color.accent}
          maxLength={200}
          accessibilityLabel={copy.workoutIdeas.noteLabel}
          style={styles.input}
        />
      </View>

      {made.kind === 'limit' ? (
        <>
          <AppText tone="secondary" testID="workout-ideas-limit">
            {made.guest ? copy.workoutIdeas.limitGuest : copy.workoutIdeas.limit}
          </AppText>
          <PlusLimitLink scope={made.scope} from="workouts" />
        </>
      ) : null}
      {made.kind === 'fallback' ? (
        <AppText tone="secondary" testID="workout-ideas-fallback">
          {copy.workoutIdeas.fallback}
        </AppText>
      ) : null}

      {made.kind === 'ok' ? (
        <View style={styles.section} testID="workout-ideas-made">
          <View style={styles.labelRow}>
            <Icon name="sparkles" tint={color.accent} small />
            <SectionLabel>{copy.workoutIdeas.madeForYou}</SectionLabel>
          </View>
          {made.workouts.map((w) => (
            <WorkoutCard key={w.key} idea={w} madeForYou />
          ))}
        </View>
      ) : null}

      <View style={styles.section} testID="workout-ideas-ready">
        <SectionLabel>{copy.workoutIdeas.ready}</SectionLabel>
        {ready.map((w) => (
          <WorkoutCard key={w.key} idea={w} madeForYou={false} />
        ))}
      </View>
    </Screen>
  );
}

function WorkoutCard({ idea, madeForYou }: { idea: WorkoutIdea; madeForYou: boolean }) {
  const shown = idea.moves.slice(0, PREVIEW_MOVES);
  const rounds = copy.workoutIdeas.rounds(idea.rounds);
  return (
    <View style={[styles.card, madeForYou && styles.cardMade]} testID={`workout-idea-${idea.key}`}>
      <AppText variant="bodyLarge" weight="semibold">
        {idea.name}
      </AppText>
      <AppText tone="secondary">{idea.hook}</AppText>
      <View style={styles.chips}>
        <Chip text={copy.workoutIdeas.minutes(idea.minutes)} />
        <Chip text={copy.workoutIdeas.intensities[idea.intensity]} />
        {rounds ? <Chip text={rounds} /> : null}
      </View>
      <View style={styles.moves}>
        {shown.map((m, i) => (
          <View key={`${i}-${m.name}`} style={styles.move}>
            <View style={styles.dot} />
            <AppText variant="small" weight="semibold" style={styles.flex}>
              {m.name}
            </AppText>
            <AppText variant="small" tone="secondary">
              {m.detail}
            </AppText>
          </View>
        ))}
        {idea.moves.length > PREVIEW_MOVES ? (
          <AppText variant="caption" tone="secondary">
            {copy.workoutIdeas.andMore(idea.moves.length - PREVIEW_MOVES)}
          </AppText>
        ) : null}
      </View>
      <CookItButton
        testID={`workout-idea-${idea.key}-start`}
        label={copy.workoutIdeas.start}
        detail={copy.workoutIdeas.moves(idea.moves.length * idea.rounds)}
        onPress={() => startWorkout(idea, madeForYou)}
      />
    </View>
  );
}

function Chip({ text }: { text: string }) {
  return (
    <View style={styles.chip}>
      <AppText variant="caption" weight="semibold">
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pick: { gap: spacing.sm },
  input: {
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
  },
  section: { gap: spacing.md },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  card: {
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  cardMade: { borderColor: color.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderRadius: radius.pill, backgroundColor: color.surfaceRaised, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  moves: { gap: spacing.xs },
  move: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: spacing.xs, height: spacing.xs, borderRadius: radius.pill, backgroundColor: color.accent },
});
