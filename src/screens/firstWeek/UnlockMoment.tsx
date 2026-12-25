// Stage 54: a game has arrived. The screen dims, a gold gift rocks a few times,
// then pops open with a haptic and a chime: the gift turns into what arrived,
// gold rays turn slowly behind it and confetti flies. Then what it is, and a
// button straight to it. Day 7 is the week-done trophy, with what arrived
// listed. With Reduce Motion the gift is simply open.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { firstDaysLogged, type UnlockKey } from '@core/firstWeek.ts';
import { withName } from '@core/personal.ts';
import type { LocalDate } from '@core/types.ts';

import { Ambient } from '@/components/Ambient.tsx';
import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { loopOf } from '@/components/loopOf.ts';
import { materialFor, Plate } from '@/components/Material.tsx';
import { copy } from '@/copy/en-US.ts';
import { GUIDE_ICON } from '@/firstWeek/tour.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useFullScreenMoment } from '@/moments/fullScreen.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, gutter, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const fw = copy.firstWeek;
/** Days a week-done line needs before it's said (a quieter week just gets the trophy). */
const GRAD_DAYS_SAID_FROM = 3;
const RAYS = 12;
/** When the gift opens: a beat, then four rocks and back to center. */
const OPEN_AT = duration.unlockWait + duration.unlockShake * 5;

export interface UnlockMomentProps {
  /** What just arrived (none when only the week-done trophy is left to show). */
  keys: UnlockKey[];
  day: number;
  /** Opened early from the Home card. */
  early: boolean;
  /** Day 7: the first week is done. */
  graduate: boolean;
  /** Every day with a meal logged, for the week-done line. */
  daysLogged: readonly LocalDate[];
  today: LocalDate;
  name: string | null;
  onTry: (key: UnlockKey) => void;
  onClose: () => void;
}

export function UnlockMoment({ keys, day, early, graduate, daysLogged, today, name, onTry, onClose }: UnlockMomentProps) {
  useFullScreenMoment();
  const shown = firstDaysLogged(day, today, daysLogged);
  const reduceMotion = useReduceMotion();
  const [shake] = useState(() => new Animated.Value(0));
  const [opened] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      opened.setValue(1);
      playHaptic('milestone');
      playSound('badge');
      return;
    }
    const rock = (to: number) => Animated.timing(shake, { toValue: to, duration: duration.unlockShake, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const open = Animated.sequence([
      Animated.delay(duration.unlockWait),
      rock(1),
      rock(-1),
      rock(1),
      rock(-1),
      rock(0),
      Animated.spring(opened, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
    ]);
    const spin = loopOf(Animated.timing(turn, { toValue: 1, duration: duration.unlockRaysTurn, easing: Easing.linear, useNativeDriver: true }));
    open.start();
    spin.start();
    const ding = setTimeout(() => {
      playHaptic('milestone');
      playSound('badge');
    }, OPEN_AT);
    return () => {
      open.stop();
      spin.stop();
      clearTimeout(ding);
    };
  }, [reduceMotion, shake, opened, turn]);

  const one = keys.length === 1 ? keys[0] : null;
  const icon: IconName = one && !graduate ? GUIDE_ICON[one] : 'trophy';
  const eyebrow = graduate ? fw.gradEyebrow : early ? fw.earlyEyebrow : fw.unlockedEyebrow(day);
  const title = graduate ? withName(fw.gradTitle, name) : fw.newTitle(fw.names[keys[0]]);
  const body = graduate ? fw.gradBody : fw.blurbs[keys[0]];
  const textAt = reduceMotion ? 0 : OPEN_AT;

  const rotate = shake.interpolate({ inputRange: [-1, 1], outputRange: [`-${size.unlockShakeDeg}deg`, `${size.unlockShakeDeg}deg`] });
  const vaultScale = opened.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  const giftFade = opened.interpolate({ inputRange: [0, 0.4], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' });
  const iconFade = opened.interpolate({ inputRange: [0.3, 1], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' });
  const iconScale = opened.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  const raysTurn = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const raysFade = opened.interpolate({ inputRange: [0, 1], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' });

  return (
    <Pressable style={styles.scrim} onPress={onClose} testID="unlock-moment" accessibilityRole="button" accessibilityHint={copy.moments.tapToClose}>
      <Ambient tone={graduate ? 'protein' : 'energy'} />
      <Confetti delayMs={OPEN_AT} />
      <View style={styles.center}>
        <View style={styles.stage} accessible accessibilityLabel={fw.arriving}>
          <Animated.View pointerEvents="none" style={[styles.rays, { opacity: raysFade, transform: [{ rotate: raysTurn }] }]}>
            {Array.from({ length: RAYS }, (_, i) => (
              <View key={i} style={[styles.ray, { transform: [{ rotate: `${(i * 180) / RAYS}deg` }] }]} />
            ))}
          </Animated.View>
          <Animated.View style={[styles.vault, { transform: [{ rotate }, { scale: vaultScale }] }]}>
            <View style={styles.vaultFill}>
              <Plate material={materialFor(graduate ? gradient.firstWeekDone : gradient.unlockVault)} />
            </View>
            <Animated.View style={[styles.glyph, { opacity: giftFade, transform: [{ scale: size.burstScale }] }]}>
              <Icon name="gift" tint={color.onPrimary} big />
            </Animated.View>
            <Animated.View style={[styles.glyph, { opacity: iconFade, transform: [{ scale: Animated.multiply(iconScale, size.burstScale) }] }]} testID="unlock-icon">
              <Icon name={icon} tint={color.onPrimary} big />
            </Animated.View>
          </Animated.View>
        </View>

        <FadeIn delayMs={textAt} style={styles.words}>
          <AppText variant="small" weight="semibold" tone="gold" align="center" testID="unlock-eyebrow">
            {eyebrow}
          </AppText>
          <AppText variant="headline" weight="bold" align="center" accessibilityLiveRegion="polite" testID="unlock-title">
            {title}
          </AppText>
          <AppText variant="bodyLarge" tone="secondary" align="center">
            {body}
          </AppText>
          {graduate && shown.count >= GRAD_DAYS_SAID_FROM ? (
            <AppText variant="body" weight="semibold" tone="gold" align="center" testID="unlock-grad-days">
              {shown.every ? fw.gradEvery : fw.gradDays(shown.count)}
            </AppText>
          ) : null}
          {graduate && keys.length > 0 ? (
            <View style={styles.list}>
              {keys.map((k) => (
                <View key={k} style={styles.row} testID={`unlock-row-${k}`}>
                  <View style={styles.rowIcon}>
                    <LinearGradient colors={gradient.weekNode} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                    <Icon name={GUIDE_ICON[k]} tint={color.onPrimary} small />
                  </View>
                  <AppText variant="body" weight="semibold" style={styles.flex}>
                    {fw.names[k]}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
        </FadeIn>
      </View>

      <FadeIn delayMs={textAt + duration.stagger} style={styles.actions}>
        {one ? (
          <>
            <SecondaryButton testID="unlock-try" label={fw.tryIt[one]} leading={<Icon name={GUIDE_ICON[one]} tint={color.accent} small />} onPress={() => onTry(one)} />
            <TextLink testID="unlock-later" tone="muted" label={fw.later} onPress={onClose} />
          </>
        ) : (
          <SecondaryButton testID="unlock-go" label={fw.gradKeep} onPress={onClose} />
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
  stage: { width: size.unlockVault, height: size.unlockVault, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: size.unlockRays, height: size.unlockRays, alignItems: 'center', justifyContent: 'center' },
  ray: { position: 'absolute', width: size.unlockRayWidth, height: size.unlockRays, borderRadius: radius.pill, backgroundColor: color.unlockRay },
  vault: {
    width: size.unlockVault,
    height: size.unlockVault,
    borderRadius: radius.pill,
    borderWidth: size.unlockRim,
    borderColor: color.unlock,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: color.unlock,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
    elevation: size.glowBlur / 2,
  },
  vaultFill: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, overflow: 'hidden' },
  glyph: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  words: { gap: spacing.sm, alignSelf: 'stretch' },
  list: { gap: spacing.sm, marginTop: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    backgroundColor: color.glass,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.md,
  },
  rowIcon: { width: size.weekNode, height: size.weekNode, borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  actions: { gap: spacing.sm },
}));
