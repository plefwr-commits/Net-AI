// Stage 55: welcome back. The screen dims on a cold ember that glows a few
// times while gold sparks rise off it, then it catches: the flame springs up
// with a haptic, a gold ring bursts out, and confetti flies. Then a warm hello
// with what's still theirs (level, best streak, badges), the comeback run it
// starts, and a button straight to logging. The ring stays as a soft halo. No sound (sounds are for logs and
// wins). With Reduce Motion the flame is simply lit.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { COMEBACK_XP, RUN_DAYS } from '@core/comeback.ts';
import { withName } from '@core/personal.ts';

import { Ambient } from '@/components/Ambient.tsx';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { FlameIcon } from '@/components/StreakFlame.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useFullScreenMoment } from '@/moments/fullScreen.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gutter, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const cb = copy.comeback;
const SPARKS = 7;
/** When the flame catches: the ember glows twice while the sparks rise. */
const CATCH_AT = duration.relightEmber * 2;
/** Where each spark leaves the ember, as a share of the stage's width from its center. */
const SPARK_X = [-0.22, 0.14, -0.06, 0.26, -0.3, 0.04, 0.2];

export interface RelightMomentProps {
  name: string | null;
  level: number;
  bestStreak: number;
  badges: number;
  /** They already logged today (a widget, Siri or the watch): day 1 is done. */
  dayOneDone: boolean;
  onLog: () => void;
  onClose: () => void;
}

export function RelightMoment({ name, level, bestStreak, badges, dayOneDone, onLog, onClose }: RelightMomentProps) {
  useFullScreenMoment();
  const reduceMotion = useReduceMotion();
  const [ember] = useState(() => new Animated.Value(0));
  const [lit] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [ring] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [sparks] = useState(() => Array.from({ length: SPARKS }, () => new Animated.Value(0)));

  useEffect(() => {
    if (reduceMotion) {
      lit.setValue(1);
      ring.setValue(1);
      playHaptic('milestone');
      return;
    }
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(ember, { toValue: 1, duration: duration.relightEmber / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(ember, { toValue: 0, duration: duration.relightEmber / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
      { iterations: 2 },
    );
    const rise = Animated.stagger(
      duration.relightSparkStagger,
      sparks.map((s) => Animated.timing(s, { toValue: 1, duration: duration.relightSpark, easing: Easing.out(Easing.quad), useNativeDriver: true })),
    );
    const light = Animated.sequence([
      Animated.delay(CATCH_AT),
      Animated.parallel([
        Animated.spring(lit, { toValue: 1, friction: 4, tension: 70, useNativeDriver: true }),
        Animated.timing(ring, { toValue: 1, duration: duration.relightRing, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    ]);
    glow.start();
    rise.start();
    light.start();
    const buzz = setTimeout(() => playHaptic('milestone'), CATCH_AT);
    return () => {
      glow.stop();
      rise.stop();
      light.stop();
      clearTimeout(buzz);
    };
  }, [reduceMotion, ember, lit, ring, sparks]);

  const emberGlow = ember.interpolate({ inputRange: [0, 1], outputRange: [opacity.muted, opacity.full] });
  const emberFade = lit.interpolate({ inputRange: [0, 0.3], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' });
  const flameFade = lit.interpolate({ inputRange: [0, 0.4], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' });
  const flameScale = lit.interpolate({ inputRange: [0, 1], outputRange: [0.3, size.relightFlameScale] });
  const ringScale = ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const ringFade = ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [opacity.none, opacity.full, opacity.muted] });
  const textAt = reduceMotion ? 0 : CATCH_AT + duration.stagger;

  const kept: { key: string; icon: IconName; label: string }[] = [
    ...(level > 1 ? [{ key: 'level', icon: 'trophy' as const, label: cb.keptLevel(level) }] : []),
    ...(bestStreak > 1 ? [{ key: 'best', icon: 'flame' as const, label: cb.keptBest(bestStreak) }] : []),
    ...(badges > 0 ? [{ key: 'badges', icon: 'medal' as const, label: cb.keptBadges(badges) }] : []),
  ];

  return (
    <Pressable style={styles.scrim} onPress={onClose} testID="relight-moment" accessibilityRole="button" accessibilityHint={copy.moments.tapToClose}>
      <Ambient tone="protein" />
      <Confetti delayMs={reduceMotion ? 0 : CATCH_AT} />
      <View style={styles.center}>
        <View style={styles.stage} accessible accessibilityLabel={cb.flameLabel}>
          <Animated.View pointerEvents="none" style={[styles.ring, { opacity: ringFade, transform: [{ scale: ringScale }] }]} />
          <View style={styles.disc}>
            <LinearGradient colors={[color.comebackFaint, color.comebackSoft]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          </View>
          {reduceMotion
            ? null
            : sparks.map((s, i) => (
                <Animated.View
                  key={i}
                  pointerEvents="none"
                  style={[
                    styles.spark,
                    {
                      opacity: s.interpolate({ inputRange: [0, 0.2, 1], outputRange: [opacity.none, opacity.full, opacity.none] }),
                      transform: [
                        { translateX: SPARK_X[i] * size.relightStage },
                        { translateY: s.interpolate({ inputRange: [0, 1], outputRange: [0, -size.relightRise] }) },
                        { scale: s.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) },
                      ],
                    },
                  ]}
                />
              ))}
          <Animated.View style={[styles.glyph, styles.ember, { opacity: Animated.multiply(emberFade, emberGlow) }]} testID="relight-ember">
            <FlameIcon lit={false} big />
          </Animated.View>
          <Animated.View style={[styles.glyph, { opacity: flameFade, transform: [{ scale: flameScale }] }]} testID="relight-flame">
            <FlameIcon lit big tier="blaze" />
          </Animated.View>
        </View>

        <FadeIn delayMs={textAt} style={styles.words}>
          <AppText variant="small" weight="semibold" tone="gold" align="center">
            {cb.welcomeEyebrow}
          </AppText>
          <AppText variant="headline" weight="bold" align="center" accessibilityLiveRegion="polite" testID="relight-title">
            {withName(cb.welcomeTitle, name)}
          </AppText>
          <AppText variant="bodyLarge" tone="secondary" align="center">
            {cb.welcomeBody}
          </AppText>
          {kept.length > 0 ? (
            <View style={styles.chips} testID="relight-kept">
              {kept.map((k) => (
                <View key={k.key} style={styles.chip} testID={`relight-kept-${k.key}`}>
                  <Icon name={k.icon} tint={color.gold} small />
                  <AppText variant="caption" weight="semibold">
                    {k.label}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.run} testID="relight-run">
            <Icon name="arrow-redo" tint={color.comeback} small />
            <AppText variant="small" weight="semibold" style={styles.flex}>
              {dayOneDone ? cb.welcomeDayOne(RUN_DAYS - 1, COMEBACK_XP) : cb.welcomeRun(RUN_DAYS, COMEBACK_XP)}
            </AppText>
          </View>
        </FadeIn>
      </View>

      <FadeIn delayMs={textAt + duration.stagger} style={styles.actions}>
        {dayOneDone ? (
          <SecondaryButton testID="relight-go" label={copy.firstWeek.letsGo} onPress={onClose} />
        ) : (
          <>
            <SecondaryButton testID="relight-log" label={cb.relight} leading={<Icon name="flame" tint={color.accent} small />} onPress={onLog} />
            <TextLink testID="relight-later" tone="muted" label={cb.lookAround} onPress={onClose} />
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
  stage: { width: size.relightStage, height: size.relightStage, alignItems: 'center', justifyContent: 'center' },
  disc: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    overflow: 'hidden',
    borderWidth: size.unlockRim,
    borderColor: color.comebackSoft,
  },
  ring: {
    position: 'absolute',
    width: size.relightRing,
    height: size.relightRing,
    borderRadius: radius.pill,
    borderWidth: size.unlockRim,
    borderColor: color.comebackRing,
    shadowColor: color.comebackSpark,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  spark: {
    position: 'absolute',
    bottom: size.relightStage / 3,
    width: size.relightSpark,
    height: size.relightSpark,
    borderRadius: radius.pill,
    backgroundColor: color.comebackSpark,
    shadowColor: color.comebackSpark,
    shadowOpacity: opacity.full,
    shadowRadius: size.relightSpark,
    shadowOffset: { width: 0, height: 0 },
  },
  glyph: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ember: { transform: [{ scale: size.relightFlameScale }] },
  words: { gap: spacing.sm, alignSelf: 'stretch' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: color.glass,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  run: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: color.comebackFaint,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  flex: { flex: 1 },
  actions: { gap: spacing.sm },
}));
