// The Talk to log mic: a glowing orb that breathes while it waits, swells with
// your voice and sends out sound rings while it listens, and spins while it
// reads. With Reduce Motion it stays still and only its colors change.

import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { loopOf } from '@/components/loopOf.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size } from '@/theme/tokens.ts';

export type OrbMode = 'idle' | 'listening' | 'reading';

const RINGS = [0, 1, 2];

export function VoiceOrb({ mode, level, onPress, label, disabled = false }: { mode: OrbMode; level: Animated.Value; onPress: () => void; label: string; disabled?: boolean }) {
  const reduceMotion = useReduceMotion();
  const [breath] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const [rings] = useState(() => RINGS.map(() => new Animated.Value(0)));

  useEffect(() => {
    if (reduceMotion) return;
    const runs: Animated.CompositeAnimation[] = [];
    if (mode === 'idle') {
      const half = duration.coachBreath / 2;
      runs.push(
        Animated.loop(
          Animated.sequence([
            Animated.timing(breath, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(breath, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ),
      );
    }
    if (mode === 'listening') {
      rings.forEach((ring, i) => {
        ring.setValue(0);
        runs.push(
          Animated.sequence([
            Animated.delay(i * duration.voiceRingStagger),
            loopOf(Animated.timing(ring, { toValue: 1, duration: duration.voiceRing, easing: Easing.out(Easing.quad), useNativeDriver: true })),
          ]),
        );
      });
    }
    if (mode === 'reading') {
      spin.setValue(0);
      runs.push(loopOf(Animated.timing(spin, { toValue: 1, duration: duration.voiceSpin, easing: Easing.linear, useNativeDriver: true })));
    }
    for (const r of runs) r.start();
    return () => {
      for (const r of runs) r.stop();
      breath.setValue(0);
      for (const ring of rings) ring.setValue(0);
    };
  }, [mode, reduceMotion, breath, spin, rings]);

  const breathScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, size.voiceBreath] });
  const voiceScale = reduceMotion ? 1 : Animated.add(1, Animated.multiply(level, size.voiceLevelScale));
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const colors = mode === 'reading' ? gradient.swap : gradient.flame;
  const listening = mode === 'listening';

  return (
    <View style={styles.stage}>
      {RINGS.map((i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={[
            styles.ring,
            reduceMotion
              ? { opacity: listening ? opacity.soft : opacity.none }
              : {
                  opacity: rings[i].interpolate({ inputRange: [0, 1], outputRange: [listening ? opacity.soft : opacity.none, opacity.none] }),
                  transform: [{ scale: rings[i].interpolate({ inputRange: [0, 1], outputRange: [1, size.voiceRingScale] }) }],
                },
          ]}
        />
      ))}
      <Animated.View pointerEvents="none" style={[styles.glow, { backgroundColor: mode === 'reading' ? color.swapSoft : color.accentSoft, transform: [{ scale: voiceScale }] }]} />
      <Pressable
        testID="voice-orb"
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
      >
        <Animated.View style={[styles.core, { transform: [{ scale: Animated.multiply(breathScale, voiceScale) }] }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
            <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill} />
          </Animated.View>
          <Ionicons name={mode === 'reading' ? 'sparkles' : 'mic'} size={size.voiceIcon} color={color.onPrimary} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = sheet(() => ({
  stage: { width: size.voiceGlow, height: size.voiceGlow, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    width: size.voiceOrb,
    height: size.voiceOrb,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
  },
  glow: { position: 'absolute', width: size.voiceGlow, height: size.voiceGlow, borderRadius: radius.pill },
  core: { width: size.voiceOrb, height: size.voiceOrb, borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
}));
