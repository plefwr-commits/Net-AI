// Stage 56: a freeze saved the streak. The screen dims on the flame; a ring of
// frost closes in around it with ice spikes growing on it, the flame cools, and
// the missed day frosts over above it. A beat later the ice shatters: shards
// fly out, the flame flares back with a haptic and confetti, and the ring
// settles into a soft halo. Then "Your 12-day streak is safe!", the freezes
// still held, and a button straight to logging. No sound (sounds are for logs
// and wins). With Reduce Motion it simply shows the flame lit and the words.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { addDays, isoWeekday } from '@core/days.ts';
import { withName } from '@core/personal.ts';
import { FREEZE_EVERY, FREEZE_MAX } from '@core/streak.ts';
import type { LocalDate } from '@core/types.ts';

import { Ambient } from '@/components/Ambient.tsx';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FreezeCrystals } from '@/components/FreezeCrystal.tsx';
import { Icon } from '@/components/Icon.tsx';
import { FlameIcon, flameTier } from '@/components/StreakFlame.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useFullScreenMoment } from '@/moments/fullScreen.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gutter, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const fz = copy.freezes;
const SPIKES = 6;
const SHARDS = 8;
/** When the ice breaks: the frost closes in, then holds a beat. */
const SHATTER_AT = duration.freezeFrost + duration.freezeHold;
const RING_R = size.freezeFrost / 2;

const around = (i: number, n: number, turn = 0) => ((i / n) * 2 + turn) * Math.PI;

export interface FreezeSavedMomentProps {
  name: string | null;
  streak: number;
  /** Freezes still held after this one. */
  held: number;
  /** The day the freeze covered. */
  day: LocalDate;
  today: LocalDate;
  loggedToday: boolean;
  onLog: () => void;
  onOpenFreezes: () => void;
  onClose: () => void;
}

export function FreezeSavedMoment({ name, streak, held, day, today, loggedToday, onLog, onOpenFreezes, onClose }: FreezeSavedMomentProps) {
  useFullScreenMoment();
  const reduceMotion = useReduceMotion();
  const [frost] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [burst] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [flare] = useState(() => new Animated.Value(1));
  const [spikes] = useState(() => Array.from({ length: SPIKES }, () => new Animated.Value(reduceMotion ? 1 : 0)));

  useEffect(() => {
    if (reduceMotion) {
      playHaptic('milestone');
      return;
    }
    const close = Animated.parallel([
      Animated.timing(frost, { toValue: 1, duration: duration.freezeFrost, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.stagger(
        duration.freezeFrost / (SPIKES * 2),
        spikes.map((s) => Animated.spring(s, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true })),
      ),
    ]);
    const shatter = Animated.sequence([
      Animated.delay(SHATTER_AT),
      Animated.parallel([
        Animated.timing(burst, { toValue: 1, duration: duration.freezeShatter, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(flare, { toValue: 1.25, duration: duration.freezeShatter / 3, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(flare, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
        ]),
      ]),
    ]);
    close.start();
    shatter.start();
    const buzz = setTimeout(() => playHaptic('milestone'), SHATTER_AT);
    return () => {
      close.stop();
      shatter.stop();
      clearTimeout(buzz);
    };
  }, [reduceMotion, frost, burst, flare, spikes]);

  // The frost ring closes in, then bursts out and settles into a soft halo.
  const ringScale = Animated.add(
    frost.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }),
    burst.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }),
  );
  const ringFade = Animated.multiply(
    frost.interpolate({ inputRange: [0, 1], outputRange: [opacity.none, opacity.full] }),
    burst.interpolate({ inputRange: [0, 0.5, 1], outputRange: [opacity.full, opacity.soft, opacity.muted] }),
  );
  // The ice on the flame: it cools while frozen, and the cold lifts when the ice breaks.
  const chill = Animated.multiply(frost, burst.interpolate({ inputRange: [0, 0.4], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' }));
  const iceFade = chill.interpolate({ inputRange: [0, 1], outputRange: [opacity.none, opacity.muted] });
  const spikeFade = burst.interpolate({ inputRange: [0, 0.25], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' });
  const shardFade = burst.interpolate({ inputRange: [0, 0.1, 1], outputRange: [opacity.none, opacity.full, opacity.none] });
  const shardOut = burst.interpolate({ inputRange: [0, 1], outputRange: [RING_R, RING_R + size.freezeShardFly] });
  const flameScale = Animated.multiply(flare, size.relightFlameScale);
  const textAt = reduceMotion ? 0 : SHATTER_AT + duration.stagger;

  const yesterday = addDays(today, -1);
  const dayName = day === yesterday ? fz.savedYesterday : copy.comeback.weekdays[isoWeekday(day) - 1];
  const body = loggedToday ? fz.savedBodyLogged : day === yesterday ? fz.savedBodyYesterday : fz.savedBodyDay(copy.comeback.weekdays[isoWeekday(day) - 1]);

  return (
    <Pressable style={styles.scrim} onPress={onClose} testID="freeze-saved" accessibilityRole="button" accessibilityHint={copy.moments.tapToClose}>
      <Ambient tone="freeze" />
      <Confetti delayMs={reduceMotion ? 0 : SHATTER_AT} />
      <View style={styles.center}>
        <View style={styles.stage} accessible accessibilityLabel={fz.stageLabel}>
          <View style={styles.disc}>
            <LinearGradient colors={[color.freezeFaint, color.surface]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          </View>
          <Animated.View pointerEvents="none" style={[styles.ring, { opacity: ringFade, transform: [{ scale: ringScale }] }]} testID="freeze-ring" />
          {reduceMotion
            ? null
            : spikes.map((s, i) => (
                <Animated.View
                  key={`spike-${i}`}
                  pointerEvents="none"
                  style={[
                    styles.spike,
                    {
                      opacity: Animated.multiply(s, spikeFade),
                      transform: [
                        { translateX: Math.cos(around(i, SPIKES, -0.5)) * RING_R },
                        { translateY: Math.sin(around(i, SPIKES, -0.5)) * RING_R },
                        { rotate: `${45 + (i * 360) / SPIKES}deg` },
                        { scale: s },
                      ],
                    },
                  ]}
                />
              ))}
          {reduceMotion
            ? null
            : Array.from({ length: SHARDS }, (_, i) => {
                const a = around(i, SHARDS, 0.12);
                return (
                  <Animated.View
                    key={`shard-${i}`}
                    pointerEvents="none"
                    style={[
                      styles.shard,
                      {
                        opacity: shardFade,
                        transform: [
                          { translateX: Animated.multiply(shardOut, Math.cos(a)) },
                          { translateY: Animated.multiply(shardOut, Math.sin(a)) },
                          { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['45deg', `${45 + (i % 2 === 0 ? 180 : -180)}deg`] }) },
                        ],
                      },
                    ]}
                  />
                );
              })}
          <Animated.View style={[styles.glyph, { transform: [{ scale: flameScale }] }]} testID="freeze-flame">
            <FlameIcon lit big tier={flameTier(streak)} />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.ice, { opacity: iceFade }]} />
          {reduceMotion ? null : (
            <Animated.View style={[styles.day, { opacity: chill }]} testID="freeze-day">
              <Icon name="snow" tint={color.freeze} small />
              <AppText variant="caption" weight="semibold">
                {dayName}
              </AppText>
            </Animated.View>
          )}
        </View>

        <FadeIn delayMs={textAt} style={styles.words}>
          <AppText variant="small" weight="semibold" tone="freeze" align="center">
            {fz.savedEyebrow}
          </AppText>
          <AppText variant="headline" weight="bold" align="center" accessibilityLiveRegion="polite" testID="freeze-saved-title">
            {withName(fz.savedTitle(streak), name)}
          </AppText>
          <AppText variant="bodyLarge" tone="secondary" align="center" testID="freeze-saved-body">
            {body}
          </AppText>
          <Pressable style={styles.held} onPress={onOpenFreezes} accessibilityRole="button" testID="freeze-saved-held">
            <FreezeCrystals
              held={held}
              max={FREEZE_MAX}
              toward={0}
              every={FREEZE_EVERY}
              accessibilityLabel={fz.crystalsLabel(held, FREEZE_MAX)}
              testID="freeze-saved-crystals"
            />
            <AppText variant="small" weight="semibold" style={styles.flex}>
              {held > 0 ? fz.savedHeld(held) : fz.savedNone(FREEZE_EVERY)}
            </AppText>
            <Icon name="chevron-forward" tint={color.textMuted} small />
          </Pressable>
        </FadeIn>
      </View>

      <FadeIn delayMs={textAt + duration.stagger} style={styles.actions}>
        {loggedToday ? (
          <SecondaryButton testID="freeze-saved-nice" label={fz.nice} onPress={onClose} />
        ) : (
          <>
            <SecondaryButton testID="freeze-saved-log" label={fz.keepGoing} leading={<Icon name="flame" tint={color.accent} small />} onPress={onLog} />
            <TextLink testID="freeze-saved-later" tone="muted" label={fz.later} onPress={onClose} />
          </>
        )}
      </FadeIn>
    </Pressable>
  );
}

const styles = sheet(() => ({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: color.scrim,
    justifyContent: 'center',
    paddingHorizontal: gutter,
    paddingVertical: spacing.huge,
    gap: spacing.xxl,
  },
  center: { alignItems: 'center', gap: spacing.xl },
  stage: { width: size.freezeStage, height: size.freezeStage, alignItems: 'center', justifyContent: 'center' },
  disc: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    overflow: 'hidden',
    borderWidth: size.unlockRim,
    borderColor: color.freezeSoft,
  },
  ring: {
    position: 'absolute',
    width: size.freezeFrost,
    height: size.freezeFrost,
    borderRadius: radius.pill,
    borderWidth: size.unlockRim,
    borderColor: color.freeze,
    backgroundColor: color.freezeFaint,
    shadowColor: color.freeze,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  spike: {
    position: 'absolute',
    width: size.freezeSpike,
    height: size.freezeSpike,
    borderRadius: radius.sm / 3,
    backgroundColor: color.freeze,
    borderWidth: size.borderWidth,
    borderColor: color.freezeShine,
  },
  shard: {
    position: 'absolute',
    width: size.freezeShard,
    height: size.freezeShard,
    borderRadius: radius.sm / 3,
    backgroundColor: color.freeze,
    shadowColor: color.freeze,
    shadowOpacity: opacity.full,
    shadowRadius: size.freezeShard,
    shadowOffset: { width: 0, height: 0 },
  },
  glyph: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ice: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    backgroundColor: color.freezeSoft,
  },
  day: {
    position: 'absolute',
    top: -size.freezeDay,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    borderWidth: size.borderWidth,
    borderColor: color.freeze,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  words: { gap: spacing.sm, alignSelf: 'stretch' },
  held: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: color.freezeFaint,
    borderWidth: size.borderWidth,
    borderColor: color.freezeSoft,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  flex: { flex: 1 },
  actions: { gap: spacing.sm },
}));
