// Stage 57: the golden invite ticket. Gold to amber, a PLUS pill, "1 month
// free" and the code in six tiles on top; a row of holes with a bite out of
// each side where it tears; the stub underneath. A band of light crosses it
// every few seconds. The ticket-opening screen rocks it when a code doesn't
// work and tears it in two when it opens (`torn` goes 0 to 1): the top lifts,
// the stub tips and falls away. Still with Reduce Motion.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { INVITE_CODE_LENGTH } from '@core/invites.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, letterSpacing, opacity, radius, readable, size, spacing } from '@/theme/tokens.ts';

const iv = copy.invites;
const HOLES = 14;
const EMPTY_TILE = '•';

export interface GoldenTicketProps {
  /** The code on the ticket; null shows dots (still loading, or nothing typed yet). Shorter codes fill from the left. */
  code: string | null;
  /** The line on the stub. */
  stub: string;
  accessibilityLabel: string;
  /** The band of light crossing it. */
  shine?: boolean;
  /** Tapping the code (copies it on the invite screen). */
  onPressCode?: () => void;
  codeHint?: string;
  /** Goes up by one each time it should rock (a code that didn't work). */
  shakeKey?: number;
  /** 0 to 1 as it tears open. */
  torn?: Animated.Value;
  testID?: string;
}

export function GoldenTicket({ code, stub, accessibilityLabel, shine = true, onPressCode, codeHint, shakeKey = 0, torn, testID }: GoldenTicketProps) {
  const reduceMotion = useReduceMotion();
  const [sweep] = useState(() => new Animated.Value(0));
  const [rock] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!shine || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, { toValue: 1, duration: duration.ticketShine, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.delay(duration.ticketShinePause),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shine, reduceMotion, sweep]);

  useEffect(() => {
    if (shakeKey === 0 || reduceMotion) return;
    const step = (to: number) => Animated.timing(rock, { toValue: to, duration: duration.ticketWiggle, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const anim = Animated.sequence([step(1), step(-1), step(1), step(-1), step(0)]);
    anim.start();
    return () => anim.stop();
  }, [shakeKey, reduceMotion, rock]);

  const letters = Array.from({ length: INVITE_CODE_LENGTH }, (_, i) => code?.[i] ?? EMPTY_TILE);
  const sweepX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-size.ticketShine * 2, size.ticketMax] });
  const rotate = rock.interpolate({ inputRange: [-1, 1], outputRange: [`-${size.ticketWiggleDeg}deg`, `${size.ticketWiggleDeg}deg`] });
  const topMove = torn
    ? {
        transform: [
          { translateY: torn.interpolate({ inputRange: [0, 1], outputRange: [0, -size.ticketLift] }) },
          { rotate: torn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `-${size.ticketWiggleDeg}deg`] }) },
          { scale: torn.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) },
        ],
        opacity: torn.interpolate({ inputRange: [0, 0.7, 1], outputRange: [opacity.full, opacity.full, opacity.none] }),
      }
    : null;
  // The glow behind the ticket goes out as soon as it starts to tear.
  const haloFade = torn ? torn.interpolate({ inputRange: [0, 0.15], outputRange: [opacity.full, opacity.none], extrapolate: 'clamp' }) : opacity.full;
  const stubMove = torn
    ? {
        transform: [
          { translateY: torn.interpolate({ inputRange: [0, 1], outputRange: [0, size.ticketDrop] }) },
          { rotate: torn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${size.ticketTearDeg}deg`] }) },
        ],
        opacity: torn.interpolate({ inputRange: [0, 0.5, 1], outputRange: [opacity.full, opacity.full, opacity.none] }),
      }
    : null;

  const tiles = (
    <View style={styles.tiles} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {letters.map((letter, i) => (
        <View key={i} style={[styles.tile, i === INVITE_CODE_LENGTH / 2 ? styles.tileGap : null]}>
          <AppText variant="title" weight="bold" tone="onPrimary" testID={testID ? `${testID}-tile-${i}` : undefined}>
            {letter}
          </AppText>
        </View>
      ))}
    </View>
  );

  return (
    <Animated.View style={[styles.wrap, { transform: [{ rotate }] }]} accessible accessibilityLabel={accessibilityLabel} testID={testID}>
      <Animated.View pointerEvents="none" style={[styles.halo, { opacity: haloFade }]} />
      <Animated.View style={[styles.top, topMove]}>
        <LinearGradient colors={gradient.inviteTicket} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.kickerRow}>
          <View style={styles.pill}>
            <Icon name="sparkles" tint={color.ticket} small />
            <AppText variant="caption" weight="semibold" style={styles.pillText}>
              {copy.plus.badge}
            </AppText>
          </View>
          <AppText variant="small" weight="semibold" tone="onPrimary" style={styles.caps}>
            {iv.ticketKicker}
          </AppText>
        </View>
        <AppText variant="headline" weight="bold" tone="onPrimary">
          {iv.ticketFree}
        </AppText>
        <AppText variant="caption" weight="semibold" tone="onPrimary" style={styles.caps}>
          {iv.ticketCodeLabel}
        </AppText>
        {onPressCode ? (
          <Pressable onPress={onPressCode} accessibilityRole="button" accessibilityLabel={codeHint ?? iv.copyCode} testID={testID ? `${testID}-code` : undefined}>
            {tiles}
          </Pressable>
        ) : (
          tiles
        )}
        {shine && !reduceMotion ? (
          <Animated.View pointerEvents="none" style={[styles.shine, { transform: [{ translateX: sweepX }, { rotate: '20deg' }] }]}>
            <LinearGradient colors={gradient.shine} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        ) : null}
      </Animated.View>
      <Animated.View style={stubMove}>
        <View style={styles.stub}>
          <LinearGradient colors={gradient.inviteStub} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Icon name="ticket" tint={color.onPrimary} small />
          <AppText variant="small" weight="semibold" tone="onPrimary" style={styles.flex}>
            {stub}
          </AppText>
        </View>
        <View pointerEvents="none" style={styles.tear}>
          <View style={styles.notch} />
          <View style={styles.holes}>
            {Array.from({ length: HOLES }, (_, i) => (
              <View key={i} style={styles.hole} />
            ))}
          </View>
          <View style={styles.notch} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: size.ticketMax,
  },
  halo: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.lg,
    backgroundColor: color.ticket,
    shadowColor: color.ticket,
    shadowOpacity: opacity.soft,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  top: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    overflow: 'hidden',
    padding: spacing.xl,
    paddingBottom: spacing.xl + spacing.xs,
    gap: spacing.sm,
  },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: color.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  pillText: { color: readable(color.ticket), letterSpacing: letterSpacing.label },
  caps: { textTransform: 'uppercase', letterSpacing: letterSpacing.label },
  tiles: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  tile: {
    width: size.ticketTile,
    height: size.ticketTileHeight,
    borderRadius: radius.sm,
    backgroundColor: color.ticketTile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileGap: { marginLeft: spacing.md },
  shine: { position: 'absolute', top: -size.ticketMax / 2, width: size.ticketShine, height: size.ticketMax * 2 },
  stub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    overflow: 'hidden',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg + spacing.xs,
    paddingBottom: spacing.lg,
  },
  flex: { flex: 1 },
  tear: {
    position: 'absolute',
    top: -size.ticketNotch / 2,
    left: -size.ticketNotch / 2,
    right: -size.ticketNotch / 2,
    height: size.ticketNotch,
    flexDirection: 'row',
    alignItems: 'center',
  },
  notch: { width: size.ticketNotch, height: size.ticketNotch, borderRadius: radius.pill, backgroundColor: color.background },
  holes: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm },
  hole: { width: size.ticketHole, height: size.ticketHole, borderRadius: radius.pill, backgroundColor: color.ticketHole },
});
