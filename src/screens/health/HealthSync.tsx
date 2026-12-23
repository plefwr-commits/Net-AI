// Apple Health and Health Connect on screen (Stage 26):
//   - HealthConnectCard: a beating heart, "Let your phone do the counting" and
//     a connect button. Connecting shows the phone's own sheet, then "Synced!"
//     with confetti and today's steps and last night's sleep counting up.
//   - LiveBadge: a pill with a softly pulsing dot, "Live" from Apple Health.
//   - SleepFromHealth: the check-in's "From Apple Health: you slept 7h 12m",
//     or "Fill it in from my phone" when not connected yet.
// Hidden on the web and on phones without either store. Reduce Motion: no
// beating, pulsing or counting.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, View } from 'react-native';

import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy } from '@/copy/en-US.ts';
import { connectHealth, healthKind, healthStore, sleepOn, stepsOn, useHealth } from '@/health/health.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** "Apple Health" or "Health Connect". */
export function sourceName(): string {
  return copy.healthSync.sources[healthKind() ?? 'apple'];
}

/** Two quick beats and a rest, looping. */
function useHeartbeat(on: boolean): Animated.Value {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on || reduceMotion) return;
    const beat = (to: number) => Animated.timing(scale, { toValue: to, duration: duration.fast, easing: Easing.out(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([beat(1.18), beat(1), beat(1.12), beat(1), Animated.delay(duration.slow * 2)]));
    loop.start();
    return () => loop.stop();
  }, [on, reduceMotion, scale]);
  return scale;
}

type Phase = 'idle' | 'busy' | 'done' | 'failed';

/** Shown until connected (and, just after connecting, as "Synced!"). */
export function HealthConnectCard({ date, testID = 'health-connect' }: { date: LocalDate; testID?: string }) {
  const health = useHealth();
  const [phase, setPhase] = useState<Phase>('idle');
  const heart = useHeartbeat(phase === 'idle' || phase === 'busy');
  if (!health.available || (health.connected && phase !== 'done')) return null;
  const source = sourceName();
  const steps = stepsOn(health, date);
  const sleep = sleepOn(health, date);

  async function connect() {
    playHaptic('select');
    setPhase('busy');
    const ok = await connectHealth(date);
    if (ok) {
      playHaptic('proteinWin');
      playSound('badge');
    }
    setPhase(ok ? 'done' : 'failed');
  }

  return (
    <View style={[styles.card, phase === 'done' && styles.cardDone]} testID={testID}>
      {phase === 'done' ? <Confetti /> : null}
      <View style={styles.head}>
        <Animated.View style={{ transform: [{ scale: heart }] }}>
          <LinearGradient colors={phase === 'done' ? gradient.flame : gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heart}>
            <Icon name={phase === 'done' ? 'checkmark' : 'heart'} tint={color.onPrimary} />
          </LinearGradient>
        </Animated.View>
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="gold">
            {source}
          </AppText>
          <AppText weight="semibold" testID={`${testID}-title`}>
            {phase === 'done' ? copy.healthSync.synced : copy.healthSync.connectTitle}
          </AppText>
        </View>
      </View>
      {phase === 'done' ? (
        steps !== null || sleep !== null ? (
          <View style={styles.stats}>
            {steps !== null ? (
              <FadeIn>
                <View style={styles.stat} testID="health-synced-steps">
                  <Icon name="walk" tint={color.energy} small />
                  <RollingNumber weight="semibold" value={steps} from={0} durationMs={duration.revealFill} format={copy.healthSync.syncedSteps} />
                </View>
              </FadeIn>
            ) : null}
            {sleep !== null ? (
              <FadeIn delayMs={duration.stagger}>
                <View style={styles.stat} testID="health-synced-sleep">
                  <Icon name="moon" tint={color.gold} small />
                  <RollingNumber weight="semibold" value={sleep} from={0} durationMs={duration.revealFill} format={(n) => copy.healthSync.syncedSleep(Math.round(n))} />
                </View>
              </FadeIn>
            ) : null}
          </View>
        ) : (
          <AppText tone="secondary">{copy.healthSync.syncedEmpty}</AppText>
        )
      ) : (
        <>
          <AppText variant="small" tone="secondary">
            {phase === 'failed' ? copy.healthSync.notAllowed(source) : copy.healthSync.connectLine}
          </AppText>
          {phase === 'busy' ? (
            <View style={styles.busy}>
              <ActivityIndicator color={color.accent} />
              <AppText weight="semibold" tone="accent">
                {copy.healthSync.connecting}
              </AppText>
            </View>
          ) : (
            <SecondaryButton
              testID={`${testID}-button`}
              label={phase === 'failed' ? copy.healthSync.tryAgain : copy.healthSync.connect(source)}
              onPress={() => void connect()}
              leading={<Icon name="heart" tint={color.accent} small />}
            />
          )}
        </>
      )}
    </View>
  );
}

/** "Live" with a pulsing dot: the number is coming straight from the phone. */
export function LiveBadge({ testID }: { testID?: string }) {
  const reduceMotion = useReduceMotion();
  const [glow] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: opacity.muted, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow, reduceMotion]);
  return (
    <View style={styles.live} testID={testID} accessibilityLabel={copy.healthSync.from(sourceName())}>
      <Animated.View style={[styles.dot, { opacity: glow }]} />
      <AppText variant="caption" weight="semibold" tone="energy">
        {copy.healthSync.live}
      </AppText>
    </View>
  );
}

/**
 * The check-in's sleep line: from the phone when there's a night to show, a
 * button to connect when there isn't yet, nothing on phones without a store.
 */
export function SleepFromHealth({ date, onFilled }: { date: LocalDate; onFilled: (minutes: number) => void }) {
  const health = useHealth();
  const [busy, setBusy] = useState(false);
  const [missed, setMissed] = useState(false);
  const heart = useHeartbeat(true);
  const minutes = sleepOn(health, date);
  if (!health.available) return null;
  const source = sourceName();
  if (minutes !== null) {
    return (
      <FadeIn>
        <LinearGradient colors={gradient.swap} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fromChip} testID="gm-health-sleep">
          <Animated.View style={{ transform: [{ scale: heart }] }}>
            <Icon name="heart" tint={color.onPrimary} small />
          </Animated.View>
          <View style={styles.flex}>
            <AppText variant="caption" weight="semibold" tone="onPrimary">
              {copy.healthSync.from(source)}
            </AppText>
            <AppText weight="semibold" tone="onPrimary">
              {copy.healthSync.slept(minutes)}
            </AppText>
          </View>
          <Icon name="sparkles" tint={color.onPrimary} small />
        </LinearGradient>
      </FadeIn>
    );
  }
  if (health.connected && !missed) return null;
  return busy ? (
    <View style={styles.busy}>
      <ActivityIndicator color={color.accent} />
      <AppText weight="semibold" tone="accent">
        {copy.healthSync.connecting}
      </AppText>
    </View>
  ) : missed ? (
    <AppText variant="small" tone="secondary" testID="gm-health-missed">
      {copy.healthSync.notAllowed(source)}
    </AppText>
  ) : (
    <Pressable
      testID="gm-health-fill"
      accessibilityRole="button"
      onPress={() => {
        playHaptic('select');
        setBusy(true);
        void connectHealth(date).then((ok) => {
          setBusy(false);
          const m = sleepOn(healthStore.get(), date);
          if (ok && m !== null) {
            playHaptic('stepDone');
            playSound('quest');
            onFilled(m);
          } else setMissed(true);
        });
      }}
      style={({ pressed }) => [styles.fillPill, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Animated.View style={{ transform: [{ scale: heart }] }}>
        <Icon name="heart" tint={color.protein} small />
      </Animated.View>
      <AppText weight="semibold" tone="accent">
        {copy.healthSync.fillIn}
      </AppText>
    </Pressable>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  card: {
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.protein,
    backgroundColor: color.surface,
    padding: spacing.md,
    overflow: 'hidden',
  },
  cardDone: { borderColor: color.energy },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heart: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stats: { gap: spacing.xs },
  stat: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: size.touchMin },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accentSoft,
  },
  dot: { width: spacing.sm, height: spacing.sm, borderRadius: radius.pill, backgroundColor: color.energy },
  fromChip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  fillPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.accentSoft,
    paddingHorizontal: spacing.md,
  },
}));
