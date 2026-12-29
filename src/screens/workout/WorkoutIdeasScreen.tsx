// Workout ideas (Stage 20). Pick a time, a place and a focus (and, if you like,
// a word on equipment or a sore knee): ready-made workouts match at once, and
// "Make me a workout" has the AI build three just for you (one AI action).
// Every card shows its moves; "Start it" opens the player.

import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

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
import { PrimaryButton } from '@/components/Buttons.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { Section, SectionLabel } from '@/components/SectionLabel.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useMovesNow } from '@/move/movesNow.ts';
import { useProfile } from '@/profile/profile.ts';
import { StageMovesScreen } from '@/screens/moves/StageMovesScreen.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';
import { requestWorkoutIdeas } from '@/workouts/workoutIdeasApi.ts';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import type { AiLimitScope } from '@core/aiLimits.ts';

import { WorkoutCard } from './WorkoutCard.tsx';

type Made = { kind: 'idle' } | { kind: 'busy' } | { kind: 'ok'; workouts: WorkoutIdea[] } | { kind: 'limit'; guest: boolean; scope: AiLimitScope } | { kind: 'fallback' };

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

/** A pregnancy, the first year with a baby, or perimenopause and after has moves of its own. */
export function WorkoutIdeasScreen() {
  const { waiting, moves } = useMovesNow();
  if (waiting) return <HoldingScreen />;
  return moves ? <StageMovesScreen moves={moves} onBack={goBack} /> : <UsualIdeas />;
}

function UsualIdeas() {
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
      back={goBack}
      footer={
        <PrimaryButton
          testID="workout-ideas-make"
          label={copy.workoutIdeas.make}
          busy={made.kind === 'busy'}
          busyLabel={copy.workoutIdeas.making}
          onPress={() => void make()}
          leading={<Icon name="sparkles" tint={color.onPrimary} />}
        />
      }
    >
      <ScreenHeader title={copy.workoutIdeas.title} line={copy.workoutIdeas.subtitle} />

      <View style={styles.picks}>
        <View style={styles.pick}>
          <AppText variant="small" weight="semibold">
            {copy.workoutIdeas.time}
          </AppText>
          <Segmented
            testID="workout-ideas-time"
            options={WORKOUT_LENGTHS.map((m) => ({ value: String(m), label: copy.workoutIdeas.minutes(m) }))}
            value={String(minutes)}
            onChange={(v) => setMinutes(Number(v))}
          />
        </View>
        <View style={styles.pick}>
          <AppText variant="small" weight="semibold">
            {copy.workoutIdeas.place}
          </AppText>
          <Segmented
            testID="workout-ideas-place"
            options={WORKOUT_PLACES.map((p) => ({ value: p, label: copy.workoutIdeas.places[p] }))}
            value={place}
            onChange={setPlace}
          />
        </View>
        <View style={styles.pick}>
          <AppText variant="small" weight="semibold">
            {copy.workoutIdeas.focus}
          </AppText>
          <Segmented
            testID="workout-ideas-focus"
            columns={2}
            options={WORKOUT_FOCUSES.map((f) => ({ value: f, label: copy.workoutIdeas.focuses[f] }))}
            value={focus}
            onChange={setFocus}
          />
        </View>
        <TextField
          testID="workout-ideas-note"
          value={note}
          onChangeText={setNote}
          placeholder={copy.workoutIdeas.notePlaceholder}
          maxLength={200}
          accessibilityLabel={copy.workoutIdeas.noteLabel}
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

      <Section title={copy.workoutIdeas.ready} testID="workout-ideas-ready">
        {ready.map((w) => (
          <WorkoutCard key={w.key} idea={w} madeForYou={false} />
        ))}
      </Section>
    </Screen>
  );
}

const styles = sheet(() => ({
  pick: { gap: spacing.sm },
  picks: { gap: spacing.lg },
  section: { gap: spacing.md },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
}));
