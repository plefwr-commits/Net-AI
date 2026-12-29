// The workout player (Stage 20): a workout from Workout ideas, move by move.
// Each move is a big card with its name and how much; timed moves count down on
// a ring (pause any time) and cheer at zero. The bar fills as you go, round by
// round. At the end: "Workout done!" with confetti, then one tap logs it as a
// Power Up, for the minutes it really took (burn from the app's MET table).
// The screen stays on while it runs.

import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { formatTimer } from '@core/chef.ts';
import { minutesToLog, workoutSteps } from '@core/workoutIdeas.ts';

import { track } from '@/analytics/index.ts';
import { artFor } from '@/art/moveArt.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon } from '@/components/Icon.tsx';
import { MoveFigure } from '@/components/MoveFigure.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useProfile } from '@/profile/profile.ts';
import { StopSigns } from '@/screens/moves/StopSigns.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';
import { logWorkout } from '@/workouts/workoutActions.ts';
import { useWorkoutSession, workoutSessionStore } from '@/workouts/workoutSession.ts';

/** A browser may refuse to hold the screen on; letting go of a hold it never gave shouldn't be an error. */
const KEEP_AWAKE = { suppressDeactivateWarnings: true };

const SECOND_MS = 1000;

function leave() {
  workoutSessionStore.set(null);
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function WorkoutPlayerScreen() {
  const session = useWorkoutSession();
  const profile = useProfile();
  const [index, setIndex] = useState(0);
  const [doneAt, setDoneAt] = useState<number | null>(null);
  const short = useWindowDimensions().height < size.moveArtShortUnder;
  useKeepAwake(undefined, KEEP_AWAKE);

  if (!session || !profile) return <Redirect href="/home" />;
  const { idea, startedAt } = session;
  const steps = workoutSteps(idea);
  const step = steps[index];
  const last = index + 1 >= steps.length;

  if (doneAt !== null) {
    const minutes = minutesToLog(idea.minutes, doneAt - startedAt);
    return (
      <Screen
        close={leave}
        leaveID="workout-play-close"
        footer={
          <PrimaryButton
            testID="workout-play-log"
            label={copy.workoutPlay.logIt}
            onPress={() => {
              logWorkout({ activity: idea.activity, intensity: idea.intensity, minutes, weightKg: profile.weightKg, note: idea.name });
              track('workout_idea_done', { activity: idea.activity, minutes, made: session.madeForYou ? 'ai' : 'built_in' });
              workoutSessionStore.set(null);
              router.dismissTo('/home');
            }}
            leading={<Icon name="flame" tint={color.onPrimary} />}
          />
        }
      >
        <View style={styles.done} testID="workout-play-done">
          <Confetti />
          <LinearGradient colors={gradient.flame} style={styles.doneBadge}>
            <Icon name="trophy" tint={color.onPrimary} big />
          </LinearGradient>
          <AppText variant="headline" weight="bold" align="center" accessibilityRole="header">
            {copy.workoutPlay.doneTitle}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold" align="center">
            {idea.name}
          </AppText>
          <AppText align="center" tone="secondary" testID="workout-play-summary">
            {copy.workoutPlay.doneLine(minutes, steps.length)}
          </AppText>
          <AppText align="center" tone="gold" weight="semibold">
            {copy.workoutPlay.dayPoints}
          </AppText>
        </View>
      </Screen>
    );
  }

  function next() {
    if (last) {
      playHaptic('stepDone');
      playSound('quests');
      setDoneAt(Date.now());
      return;
    }
    playHaptic('stepDone');
    setIndex(index + 1);
  }

  const { cheers, halfway, lastMove } = copy.workoutPlay;
  const cheer = index === 0 ? null : last ? lastMove : steps.length >= 4 && index === Math.ceil(steps.length / 2) ? halfway : cheers[(index - 1) % cheers.length];
  const upNext = steps[index + 1];
  const drawn = artFor(step.move.key) !== null;

  return (
    <Screen
      close={leave}
      leaveID="workout-play-close"
      footer={
        <>
          <PrimaryButton
            testID="workout-play-next"
            label={last ? copy.workoutPlay.finish : copy.workoutPlay.next}
            onPress={next}
            leading={<Icon name={last ? 'trophy' : 'checkmark'} tint={color.onPrimary} />}
          />
          {index > 0 ? (
            <TextLink
              testID="workout-play-back"
              label={copy.workoutPlay.back}
              onPress={() => {
                playHaptic('tick');
                setIndex(index - 1);
              }}
            />
          ) : null}
        </>
      }
    >
      {/* On a short screen her drawing and its countdown need the room (the cheer too, below). */}
      {drawn && short ? null : (
        <AppText variant="small" weight="semibold" tone="secondary">
          {idea.name}
        </AppText>
      )}
      <View style={styles.head}>
        <AppText weight="semibold" tone="accent" testID="workout-play-move-of">
          {copy.workoutPlay.moveOf(index + 1, steps.length)}
        </AppText>
        {idea.rounds > 1 ? (
          <AppText weight="semibold" tone="secondary" testID="workout-play-round">
            {copy.workoutPlay.roundOf(step.round, idea.rounds)}
          </AppText>
        ) : null}
      </View>
      <View style={styles.bar}>
        <LinearGradient
          colors={gradient.flame}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.barFill, { width: `${Math.round((index / steps.length) * 100)}%` }]}
        />
      </View>

      <View style={styles.card} testID="workout-play-move">
        <AppText variant="headline" weight="bold" align="center">
          {step.move.name}
        </AppText>
        {/* Under a drawing, the countdown says how long. */}
        {drawn && step.move.seconds ? null : (
          <AppText variant="bodyLarge" weight="semibold" tone="accent" align="center" testID="workout-play-detail">
            {step.move.detail}
          </AppText>
        )}
        <MoveFigure key={step.move.key} move={step.move.key} bump={session.her?.bump} width={short ? size.moveArtShort : size.moveArt} />
        {step.move.how ? (
          <AppText align="center" testID="workout-play-how">
            {step.move.how}
          </AppText>
        ) : null}
        {step.move.seconds ? <MoveTimer key={index} seconds={step.move.seconds} small={drawn} /> : null}
        {cheer && !(drawn && short) ? (
          <AppText tone="secondary" align="center">
            {cheer}
          </AppText>
        ) : null}
      </View>

      {upNext ? (
        <AppText tone="secondary" align="center" testID="workout-play-up-next">
          {copy.workoutPlay.upNext(upNext.move.name)}
        </AppText>
      ) : null}
      {session.her ? <StopSigns group={session.her.stops} testID="workout-play-stop" /> : null}
    </Screen>
  );
}

function MoveTimer({ seconds, small }: { seconds: number; /** Beside its button, where a drawing needs the room. */ small: boolean }) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(true);
  const done = left <= 0;
  useEffect(() => {
    if (!running || done) return;
    const id = setInterval(() => setLeft((l) => Math.max(0, l - 1)), SECOND_MS);
    return () => clearInterval(id);
  }, [running, done]);
  // Time's up: a buzz and a ding, once.
  useEffect(() => {
    if (!done) return;
    playHaptic('stepDone');
    playSound('quest');
  }, [done]);

  const d = small ? size.moveTimer : size.chefTimer;
  const stroke = small ? size.moveRing : size.chefRing;
  const r = (d - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <View style={[styles.timer, small ? styles.timerSmall : null]} testID="workout-play-timer">
      <View>
        <Svg width={d} height={d}>
          <Circle cx={d / 2} cy={d / 2} r={r} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
          <Circle
            cx={d / 2}
            cy={d / 2}
            r={r}
            stroke={done ? color.gold : color.accent}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - left / seconds)}
            transform={`rotate(-90 ${d / 2} ${d / 2})`}
          />
        </Svg>
        <View style={styles.timerCenter} pointerEvents="none">
          <AppText variant={small ? 'body' : 'title'} weight="bold" tone={done ? 'gold' : 'default'} testID="workout-play-left">
            {formatTimer(left)}
          </AppText>
        </View>
      </View>
      {done ? (
        <AppText weight="semibold" tone="gold" testID="workout-play-time-up">
          {copy.workoutPlay.timeUp}
        </AppText>
      ) : (
        <SecondaryButton
          testID="workout-play-pause"
          label={running ? copy.workoutPlay.pause : copy.workoutPlay.resume}
          onPress={() => {
            playHaptic('tick');
            setRunning(!running);
          }}
          leading={<Icon name={running ? 'pause' : 'play'} tint={color.accent} />}
        />
      )}
    </View>
  );
}

const styles = sheet(() => ({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bar: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  card: {
    gap: spacing.md,
    alignItems: 'center',
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surface,
    padding: spacing.lg,
  },
  timer: { alignItems: 'center', gap: spacing.sm },
  timerSmall: { flexDirection: 'row', gap: spacing.md },
  timerCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  done: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.xl },
  doneBadge: { width: size.chefTimer / 1.5, height: size.chefTimer / 1.5, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
}));
