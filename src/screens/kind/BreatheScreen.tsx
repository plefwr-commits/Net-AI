// Women part 2: breathe with the flower. It opens as you breathe in and closes,
// more slowly, as you breathe out. Nobody is asked to hold a breath, and a
// shorter pace is one tap away. A light tap from the phone marks each change, so
// it works with eyes closed, and a screen reader says the words. With Reduce
// Motion on, the flower stays still and the words and the count lead.
//
// Three breaths are enough for the day's flower. Nothing about it is sent.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { BREATH_PACE, breathAt, type BreathKind, type BreathPace, BREATHS, BREATHS_COUNT, bouquetOf, EVENING_FROM } from '@core/kindness.ts';
import { weekStart } from '@core/days.ts';

import { AppText } from '@/components/AppText.tsx';
import { Bouquet } from '@/components/Bouquet.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { OpeningFlower } from '@/components/OpeningFlower.tsx';
import { OptionCard } from '@/components/OptionCard.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { saveBreath, setShortBreaths, useKind } from '@/kind/kind.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { appNow } from '@/lib/time.ts';
import { useProfile } from '@/profile/profile.ts';
import { sheet } from '@/theme/sheet.ts';
import { duration, flowerOpen, size, spacing } from '@/theme/tokens.ts';

const KEEP_AWAKE = { suppressDeactivateWarnings: true };
const SECOND_MS = 1000;
const ICON: Record<BreathKind, IconName> = { quick: 'leaf-outline', settle: 'cloud-outline', sleep: 'moon-outline' };

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/for-you'));

/** The breathing itself: counts the seconds, moves the flower above it, says each change. */
function Breathing({ kind, pace, flower, onCounted, onDone }: { kind: BreathKind; pace: BreathPace; flower: Animated.Value; onCounted: () => void; onDone: () => void }) {
  const reduceMotion = useReduceMotion();
  const [seconds, setSeconds] = useState(0);
  const counted = useRef(false);
  useKeepAwake(undefined, KEEP_AWAKE);
  const { phase, count, round, rounds } = breathAt(seconds, kind, pace);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), SECOND_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!counted.current && (phase === 'done' || round > BREATHS_COUNT)) {
      counted.current = true;
      onCounted();
    }
    if (phase === 'done') onDone();
    if (phase === 'in' || phase === 'out') {
      playHaptic(phase === 'in' ? 'breathIn' : 'breathOut');
      AccessibilityInfo.announceForAccessibility(copy.kind[phase]);
    }
    if (reduceMotion) {
      flower.setValue(1);
      return;
    }
    const ms = phase === 'in' ? BREATH_PACE[pace].in * SECOND_MS : phase === 'out' ? BREATH_PACE[pace].out * SECOND_MS : duration.slow;
    const anim = Animated.timing(flower, { toValue: phase === 'in' ? 1 : 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
    // Once for each change of breath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round, reduceMotion]);

  return (
    <View style={styles.words}>
      <AppText variant="headline" weight="bold" align="center" accessibilityRole="header" testID="breathe-word">
        {copy.kind[phase === 'done' ? 'out' : phase]}
      </AppText>
      <AppText variant="title" weight="semibold" tone="accent" align="center" testID="breathe-count" accessible={false} aria-hidden>
        {phase === 'in' || phase === 'out' ? String(count) : ' '}
      </AppText>
      <AppText variant="small" tone="secondary" align="center" testID="breathe-round">
        {copy.kind.roundOf(round, rounds)}
      </AppText>
    </View>
  );
}

export function BreatheScreen() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const asked = BREATHS.find((b) => b === params.kind) ?? null;
  const profile = useProfile();
  const data = useKind();
  const [kind, setKind] = useState<BreathKind>(() => asked ?? (appNow().minutes >= EVENING_FROM ? 'sleep' : 'settle'));
  // Asked for by name (from the check-in), it starts right away.
  const [stage, setStage] = useState<'choose' | 'breathe' | 'done'>(asked ? 'breathe' : 'choose');
  const [added, setAdded] = useState(false);
  const [flower] = useState(() => new Animated.Value(0));
  const [resting] = useState(() => new Animated.Value(flowerOpen.resting));
  const reduceMotion = useReduceMotion();
  const pace: BreathPace = data.shortBreaths ? 'short' : 'usual';
  const today = appNow().date;

  // The last breath ends in full bloom.
  useEffect(() => {
    if (stage !== 'done') return;
    const anim = Animated.timing(flower, { toValue: 1, duration: reduceMotion ? 0 : duration.bloom, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [stage, flower, reduceMotion]);

  const start = () => {
    playHaptic('select');
    setAdded(false);
    setStage('breathe');
  };

  if (!profile) return <Redirect href="/" />;
  // Their own pace has to be known before the first breath.
  if (!data.loaded) return <Screen close={goBack}>{null}</Screen>;

  if (stage !== 'choose') {
    const breathing = stage === 'breathe';
    const end = copy.kind.finished[kind];
    // The same flower all the way through: it closes on the last breath, then blooms.
    return (
      <Screen
        close={goBack}
        leaveID="breathe-close"
        pageName={copy.kind.breatheTitle}
        center
        footer={
          breathing ? (
            <View style={styles.footer}>
              <AppText variant="small" tone="secondary" align="center">
                {copy.kind.dizzy}
              </AppText>
              <SecondaryButton testID="breathe-stop" label={copy.kind.stop} onPress={goBack} />
            </View>
          ) : (
            <View style={styles.footer}>
              <PrimaryButton testID="breathe-done" label={copy.kind.done} onPress={goBack} />
              {/* Before sleep, the kindest next step is putting the phone down. */}
              {kind === 'sleep' ? null : <TextLink testID="breathe-again" label={copy.kind.again} onPress={start} />}
            </View>
          )
        }
      >
        <View style={styles.middle}>
          <OpeningFlower open={flower} side={breathing ? size.flowerBig : size.flowerEnd} />
          {breathing ? (
            <Breathing
              kind={kind}
              pace={pace}
              flower={flower}
              onCounted={() => void saveBreath(appNow().date).then(setAdded)}
              onDone={() => {
                playHaptic('milestone');
                setStage('done');
              }}
            />
          ) : (
            <FadeIn style={styles.words}>
              <AppText variant="headline" weight="bold" align="center" accessibilityRole="header" testID="breathe-end">
                {end.title}
              </AppText>
              <AppText tone="secondary" align="center">
                {end.line}
              </AppText>
            </FadeIn>
          )}
          {!breathing && added ? (
            <FadeIn delayMs={duration.slow} style={styles.added}>
              <Bouquet blooms={bouquetOf(data.days, weekStart(today)).blooms} side={size.bouquetSmall} />
              <AppText weight="semibold" style={styles.shrink} testID="breathe-added">
                {copy.kind.flowerAdded}
              </AppText>
            </FadeIn>
          ) : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen close={goBack} leaveID="breathe-close" footer={<PrimaryButton testID="breathe-start" label={copy.kind.start} onPress={start} />}>
      <ScreenHeader title={copy.kind.breatheTitle} line={copy.kind.breatheLine} testID="breathe-title" />
      <View style={styles.flower}>
        <OpeningFlower open={resting} side={size.flowerSmall} />
      </View>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {BREATHS.map((b) => (
          <OptionCard
            key={b}
            testID={`breathe-${b}`}
            icon={ICON[b]}
            title={copy.kind.breaths[b].title}
            detail={copy.kind.breaths[b].detail}
            selected={kind === b}
            onPress={() => {
              playHaptic('select');
              setKind(b);
            }}
          />
        ))}
      </View>
      <Card>
        <Toggle
          testID="breathe-short"
          label={copy.kind.shorter}
          detail={copy.kind.shorterDetail}
          value={data.shortBreaths}
          onChange={(on) => {
            playHaptic('select');
            void setShortBreaths(on);
          }}
        />
      </Card>
      <AppText variant="small" tone="secondary" testID="breathe-dizzy">
        {copy.kind.dizzy}
      </AppText>
    </Screen>
  );
}

const styles = sheet(() => ({
  middle: { alignItems: 'center', gap: spacing.xl },
  words: { alignItems: 'center', gap: spacing.xs },
  footer: { gap: spacing.md },
  added: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  shrink: { flexShrink: 1 },
  flower: { alignItems: 'center' },
  choices: { gap: spacing.sm },
}));
