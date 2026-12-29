// Her stage: today's workout for a pregnancy, the first year with a baby, or
// perimenopause and after. One workout is ready when she arrives, put together
// on the phone from where she is, how today feels and what she goes easy on, and
// it says why it looks the way it does. She can change what it's for, its length
// and its place, or have the AI make new ones, which the phone checks move by
// move before she sees them.
//
// While she's pregnant and for twelve weeks after a birth, a doctor's or midwife's
// yes comes first; until then it only loosens up, breathes and walks. A headache
// or swelling noted today means a call, not a workout.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { AiLimitScope } from '@core/aiLimits.ts';
import { type Gear, GEAR } from '@core/stageMoveList.ts';
import { type Aim, asksFirst, buildStageWorkout, checkAiWorkout, type EasyOn, easyOnFor, FOCUS_OF, HER_WORDS, noteForAi } from '@core/stageMoves.ts';
import { WORKOUT_PLACES, type WorkoutIdea, type WorkoutMove } from '@core/workoutIdeas.ts';

import { track } from '@/analytics/index.ts';
import { bumpFor } from '@/art/moveArt.ts';
import { useSession } from '@/auth/session.ts';
import { stageTitle } from '@/baby/words.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FoldRow, LinkRow } from '@/components/LinkRow.tsx';
import { MoveFigure, MoveTile } from '@/components/MoveFigure.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { TextField } from '@/components/TextField.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { saveMove } from '@/move/move.ts';
import type { MovesNow } from '@/move/movesNow.ts';
import { useProfile } from '@/profile/profile.ts';
import { SignChip } from '@/screens/cycle/CycleParts.tsx';
import { openTopic } from '@/screens/feelGood/openTopic.ts';
import { GentleWeekRow } from '@/screens/gentleWeek/GentleWeekRow.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';
import { WorkoutCard } from '@/screens/workout/WorkoutCard.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, spacing } from '@/theme/tokens.ts';
import { requestWorkoutIdeas } from '@/workouts/workoutIdeasApi.ts';
import { startWorkout } from '@/workouts/workoutSession.ts';

import { StopSigns } from './StopSigns.tsx';

type Made = { kind: 'idle' } | { kind: 'busy' } | { kind: 'ok'; workouts: WorkoutIdea[]; aim: Aim } | { kind: 'limit'; guest: boolean; scope: AiLimitScope } | { kind: 'fallback' };

/** Where she is, then what these moves are for. */
function lineFor(moves: MovesNow): string {
  const { baby, stage } = moves;
  const said = baby && !(baby.kind === 'expecting' && baby.longPast) ? stageTitle(baby) : null;
  return said ? `${said}. ${copy.move.lines[stage]}` : copy.move.lines[stage];
}

export function StageMovesScreen({ moves, onBack }: { moves: MovesNow; onBack: () => void }) {
  const t = copy.move;
  const { stage, group, her } = moves;
  const [picked, setPicked] = useState<Aim | null>(null);
  const [length, setLength] = useState<number | null>(null);
  const [turn, setTurn] = useState(0);

  // Her answers can change what's on offer, so a pick only counts while it's there.
  const aim = picked && moves.aims.includes(picked) ? picked : moves.aim;
  const minutes = length !== null && moves.lengths.includes(length) ? length : moves.minutes;
  const bump = bumpFor(stage);
  const workout = buildStageWorkout(her, { aim, place: moves.place, minutes, day: moves.date, turn });

  if (moves.call) {
    return (
      <Screen back={onBack} leaveID="moves-back">
        <ScreenHeader title={t.title} testID="moves-title" />
        <Card raised testID="moves-call">
          <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
            {t.callTitle}
          </AppText>
          <AppText>{t.callWhy}</AppText>
          <AppText>{copy.baby.callLine}</AppText>
        </Card>
        <LinkRow testID="moves-breathe" icon="flower-outline" title={t.callBreathe} line={copy.kind.breaths.settle.detail} onPress={() => router.push('/breathe')} />
      </Screen>
    );
  }

  return (
    <Screen
      back={onBack}
      leaveID="moves-back"
      footer={
        <PrimaryButton
          testID="moves-start"
          label={copy.workoutIdeas.start}
          onPress={() => startWorkout(workout.idea, false, { stops: group, bump })}
          leading={<Icon name="play" tint={color.onPrimary} />}
        />
      }
    >
      <ScreenHeader title={t.title} line={lineFor(moves)} testID="moves-title" />

      {stage === 'unsure' ? <LinkRow testID="moves-where" icon="heart-outline" title={t.whereLink} line={copy.baby.askRow} onPress={() => openTopic('baby')} /> : null}
      <YesFirst moves={moves} />
      {moves.rest && !moves.done ? (
        <Card testID="moves-rest">
          <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
            {t.restTitle}
          </AppText>
          <AppText tone="secondary">{t.restLine}</AppText>
        </Card>
      ) : null}

      {moves.aims.length > 1 ? (
        <View style={styles.pick}>
          <AppText variant="small" weight="semibold">
            {t.aimAsk}
          </AppText>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {moves.aims.map((a) => (
              <SignChip
                key={a}
                one
                testID={`moves-aim-${a}`}
                label={t.aims[a]}
                on={a === aim}
                onPress={() => {
                  playHaptic('select');
                  setPicked(a);
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      <Card raised testID="moves-workout">
        <AppText variant="title" weight="bold" testID="moves-name">
          {workout.idea.name}
        </AppText>
        <AppText tone="secondary">{`${copy.workoutIdeas.minutes(minutes)}. ${t.paces[workout.idea.intensity]}`}</AppText>
        <Reasons moves={moves} />
        {/* A new one comes in move by move. */}
        <View key={workout.idea.moves.map((m) => m.name).join()} style={styles.parts}>
          {workout.warm.length > 0 ? <Part title={t.warm} moves={workout.warm} from={0} bump={bump} /> : null}
          <Part title={t.main(workout.rounds)} moves={workout.main} from={workout.warm.length} bump={bump} />
          <Part title={t.cool} moves={workout.cool} from={workout.warm.length + workout.main.length} bump={bump} />
        </View>
        <AppText variant="small" tone="secondary">
          {aim === 'ease' ? t.tapHow : `${t.tapHow} ${t.talk}`}
        </AppText>
        <TextLink
          testID="moves-another"
          label={t.another}
          onPress={() => {
            playHaptic('tick');
            setTurn(turn + 1);
          }}
        />
      </Card>

      <View style={styles.pick}>
        <AppText variant="small" weight="semibold">
          {copy.workoutIdeas.time}
        </AppText>
        <Segmented
          testID="moves-time"
          options={moves.lengths.map((m) => ({ value: String(m), label: copy.workoutIdeas.minutes(m) }))}
          value={String(minutes)}
          onChange={(v) => {
            playHaptic('select');
            setLength(Number(v));
            void saveMove({ minutes: Number(v) });
          }}
        />
      </View>
      <View style={styles.pick}>
        <AppText variant="small" weight="semibold">
          {copy.workoutIdeas.place}
        </AppText>
        <Segmented
          testID="moves-place"
          options={WORKOUT_PLACES.map((p) => ({ value: p, label: copy.workoutIdeas.places[p] }))}
          value={moves.place}
          onChange={(place) => {
            playHaptic('select');
            void saveMove({ place });
          }}
        />
      </View>

      <Fit moves={moves} />
      {her.cleared ? <NewOnes moves={moves} aim={aim} minutes={minutes} /> : null}
      <StopSigns group={group} testID="moves-stop" />
      {moves.onToday ? <GentleWeekRow testID="moves-week" /> : null}
      <AppText variant="small" tone="secondary">
        {t.notAdvice}
      </AppText>
    </Screen>
  );
}

/** A yes from her doctor or midwife, where that comes first. */
function YesFirst({ moves }: { moves: MovesNow }) {
  const t = copy.move;
  const { group, her } = moves;
  if (!asksFirst(her.stage) || her.cleared || group === 'change') return null;
  const answer = (yes: boolean) => {
    playHaptic(yes ? 'stepDone' : 'select');
    void saveMove({ cleared: { group, yes } });
  };
  if (!moves.ask) {
    return (
      <Card testID="moves-not-yet">
        <AppText variant="bodyLarge" weight="semibold">
          {t.notYetTitle}
        </AppText>
        <AppText tone="secondary">{t.notYetLine}</AppText>
        <SecondaryButton testID="moves-now-yes" label={t.nowYes} onPress={() => answer(true)} />
      </Card>
    );
  }
  return (
    <Card testID="moves-ask">
      <AppText variant="bodyLarge" weight="semibold">
        {t.askTitle}
      </AppText>
      <AppText>{t.askLine}</AppText>
      <View style={styles.answers}>
        <View style={styles.flex}>
          <SecondaryButton testID="moves-yes" label={t.askYes} onPress={() => answer(true)} />
        </View>
        <View style={styles.flex}>
          <SecondaryButton testID="moves-not" label={t.askNotYet} onPress={() => answer(false)} />
        </View>
      </View>
    </Card>
  );
}

/** Why it looks the way it does: her stage, then today, then what she asked for. */
function Reasons({ moves }: { moves: MovesNow }) {
  const t = copy.move;
  const { stage, signs, easyOn } = moves.her;
  const lines = [t.why[stage], ...signs.map((s) => t.whyToday[s]), ...easyOnFor(stage).filter((e) => easyOn.includes(e)).map((e) => t.whyEasy[e])];
  return (
    <View style={styles.reasons} testID="moves-why">
      {lines.map((line) => (
        <View key={line} style={styles.reason}>
          <Icon name="checkmark" tint={color.accent} small />
          <AppText variant="small" style={styles.flex}>
            {line}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function Part({ title, moves, from, bump }: { title: string; moves: readonly WorkoutMove[]; /** How many moves come before it. */ from: number; bump: number }) {
  return (
    <View style={styles.part}>
      <AppText variant="small" weight="semibold" tone="secondary">
        {title}
      </AppText>
      {moves.map((m, i) => (
        <FadeIn key={m.name} rise delayMs={(from + i) * duration.barStagger}>
          <MoveRow move={m} bump={bump} />
        </FadeIn>
      ))}
    </View>
  );
}

/** A move and how much of it, with her doing it. A tap shows and says how it's done. */
function MoveRow({ move, bump }: { move: WorkoutMove; bump: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      accessibilityLabel={`${move.name}. ${move.detail}`}
      accessibilityHint={copy.move.tapHow}
      onPress={() => {
        playHaptic('select');
        setOpen(!open);
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
    >
      <View style={styles.move}>
        <MoveTile move={move.key} bump={bump} />
        <AppText weight="semibold" style={styles.flex}>
          {move.name}
        </AppText>
        <AppText variant="small" tone="secondary">
          {move.detail}
        </AppText>
      </View>
      {open ? (
        <View style={styles.how}>
          <MoveFigure move={move.key} bump={bump} />
          <AppText variant="small" tone="secondary" accessibilityLiveRegion="polite">
            {move.how}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const toggled = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** What every workout goes easy on, and what she has at home. It stays that way until she changes it. */
function Fit({ moves }: { moves: MovesNow }) {
  const t = copy.move;
  const { stage, easyOn, gear, cleared } = moves.her;
  const pick = (change: { easyOn: EasyOn[] } | { gear: Gear[] }) => {
    playHaptic('select');
    void saveMove(change);
  };
  return (
    <FoldRow testID="moves-fit" icon="options-outline" title={t.fitTitle} line={t.fitLine}>
      <Card testID="moves-fit-card">
        <AppText variant="small" weight="semibold">
          {t.easyAsk}
        </AppText>
        <View style={styles.chips}>
          {easyOnFor(stage).map((e) => (
            <SignChip key={e} testID={`moves-easy-${e}`} label={t.easy[e]} on={easyOn.includes(e)} onPress={() => pick({ easyOn: toggled(easyOn, e) })} />
          ))}
        </View>
        <AppText variant="small" weight="semibold">
          {t.gearAsk}
        </AppText>
        <View style={styles.chips}>
          {GEAR.map((g) => (
            <SignChip key={g} testID={`moves-gear-${g}`} label={t.gear[g]} on={gear.includes(g)} onPress={() => pick({ gear: toggled(gear, g) })} />
          ))}
        </View>
        {asksFirst(stage) && cleared && moves.group !== 'change' ? (
          <TextLink
            inline
            testID="moves-wait"
            label={t.changeAnswer}
            onPress={() => {
              playHaptic('select');
              if (moves.group !== 'change') void saveMove({ cleared: { group: moves.group, yes: false } });
            }}
          />
        ) : null}
      </Card>
    </FoldRow>
  );
}

/** The AI makes three, from the moves to leave out and her words. The phone checks every one of them. */
function NewOnes({ moves, aim, minutes }: { moves: MovesNow; aim: Aim; minutes: number }) {
  const t = copy.move;
  const session = useSession();
  const profile = useProfile();
  const [words, setWords] = useState('');
  const [made, setMade] = useState<Made>({ kind: 'idle' });
  const { her, place, group } = moves;

  async function make() {
    playHaptic('tick');
    setMade({ kind: 'busy' });
    const focus = FOCUS_OF[aim];
    const result = await requestWorkoutIdeas({ minutes, place, focus, note: noteForAi(her, words) || null });
    if (result.status === 'ok') {
      playHaptic('stepDone');
      track('workout_ideas_made', { minutes, place, focus });
      setMade({ kind: 'ok', workouts: result.workouts, aim });
    } else if (result.status === 'limit') {
      setMade({ kind: 'limit', guest: session.status === 'ready' && session.isGuest, scope: result.scope });
    } else {
      setMade({ kind: 'fallback' });
    }
  }

  // Checked against her answers as they are now, not as they were when she asked.
  const checked = made.kind === 'ok' ? made.workouts.map((w) => checkAiWorkout(w, her, made.aim)).filter((w) => w !== null) : [];
  const swapped = checked.reduce((n, w) => n + w.swapped, 0);
  return (
    <View style={styles.section}>
      <Card testID="moves-ai">
        <View style={styles.reason}>
          <Icon name="sparkles" tint={color.accent} small />
          <SectionLabel>{t.aiTitle}</SectionLabel>
        </View>
        <AppText tone="secondary">{t.aiLine}</AppText>
        <TextField testID="moves-ai-words" value={words} onChangeText={setWords} placeholder={t.aiPlaceholder} maxLength={HER_WORDS} accessibilityLabel={t.aiTitle} />
        <SecondaryButton testID="moves-ai-make" label={made.kind === 'busy' ? t.aiMaking : t.aiMake} disabled={made.kind === 'busy'} onPress={() => void make()} />
        <AppText variant="small" tone="secondary" testID="moves-ai-private">
          {profile?.pregnantOrBreastfeeding ? `${t.aiPrivate} ${t.aiPlan}` : t.aiPrivate}
        </AppText>
      </Card>
      {made.kind === 'limit' ? (
        <>
          <AppText tone="secondary" testID="moves-ai-limit">
            {made.guest ? t.aiLimitGuest : t.aiLimit}
          </AppText>
          <PlusLimitLink scope={made.scope} from="workouts" />
        </>
      ) : null}
      {made.kind === 'fallback' || (made.kind === 'ok' && checked.length === 0) ? (
        <AppText tone="secondary" testID="moves-ai-fallback">
          {t.aiFallback}
        </AppText>
      ) : null}
      {checked.length > 0 ? (
        <View style={styles.section} testID="moves-ai-made">
          <View style={styles.reason}>
            <Icon name="shield-checkmark-outline" tint={color.accent} small />
            <AppText variant="small" weight="semibold" style={styles.flex} testID="moves-ai-checked" accessibilityLiveRegion="polite">
              {swapped === 0 ? t.aiChecked : t.aiSwapped(swapped)}
            </AppText>
          </View>
          {checked.map((w) => (
            <WorkoutCard key={w.idea.key} idea={w.idea} madeForYou her={{ stops: group, bump: bumpFor(her.stage) }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  section: { gap: spacing.md },
  pick: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  answers: { flexDirection: 'row', gap: spacing.sm },
  reasons: { gap: spacing.xs },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  parts: { gap: spacing.md, paddingTop: spacing.xs },
  part: { gap: spacing.sm },
  move: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  how: { gap: spacing.sm, paddingVertical: spacing.sm },
}));
