// Eating out (Stage 36): the pieces around the orders. The kind-of-food grid
// (tiles pop in one after another), the plate that spins while a place or menu
// is read, a spot from "Your spots" with Order again, and the menu camera.

import { CameraView } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { CUISINE_KITCHENS, type CuisineKey, cuisinesInOrder } from '@core/eatingOut.ts';
import type { Kitchen } from '@core/kitchens.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import type { Spot } from '@/eatingOut/spots.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { CameraGate } from '@/screens/log/CameraGate.tsx';

const CUISINE_ICON: Record<CuisineKey, IconName> = {
  mexican: 'sunny',
  burgers: 'fast-food',
  pizza: 'pizza',
  japanese: 'fish',
  chinese: 'cube',
  indian: 'sparkles',
  thai: 'flower',
  korean: 'flash',
  vietnamese: 'water',
  caribbean: 'boat',
  latin: 'musical-notes',
  italian: 'wine',
  steakhouse: 'flame',
  breakfast: 'egg',
  mediterranean: 'leaf',
  sandwiches: 'layers',
  chicken: 'restaurant',
  coffee: 'cafe',
  bowls: 'nutrition',
  bbq: 'bonfire',
};

/** Each tile its own color, in turn: protein, energy, swap, gold. */
const TINTS = [
  { tint: color.protein, soft: color.proteinSoft },
  { tint: color.energy, soft: color.workoutSoft },
  { tint: color.swap, soft: color.swapSoft },
  { tint: color.gold, soft: color.goldSoft },
] as const;

function CuisineTile({ cuisine, index, loved, onPick }: { cuisine: CuisineKey; index: number; loved: boolean; onPick: (c: CuisineKey) => void }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const spring = Animated.spring(pop, { toValue: 1, delay: index * duration.outTileStagger, friction: 6, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [pop, index, reduceMotion]);
  const t = TINTS[index % TINTS.length];
  return (
    <Animated.View style={[styles.tileWrap, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
      <Pressable
        testID={`out-cuisine-${cuisine}`}
        accessibilityRole="button"
        accessibilityLabel={loved ? copy.eatingOut.lovedCuisine(copy.eatingOut.cuisines[cuisine]) : copy.eatingOut.cuisines[cuisine]}
        onPress={() => {
          playHaptic('select');
          onPick(cuisine);
        }}
        style={({ pressed }) => [styles.tile, { borderColor: t.soft, opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <View style={[styles.tileIcon, { backgroundColor: t.soft }]}>
          <Icon name={CUISINE_ICON[cuisine]} tint={t.tint} />
        </View>
        {loved ? (
          <View style={styles.lovedBadge} testID={`out-cuisine-loved-${cuisine}`}>
            <Icon name="heart" tint={color.protein} small />
          </View>
        ) : null}
        <AppText variant="caption" weight="extrabold" align="center" numberOfLines={1} adjustsFontSizeToFit>
          {copy.eatingOut.cuisines[cuisine]}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

/** Stage 53: the kinds of places from a kitchen they love come first, with a heart. */
export function CuisineGrid({ loved = [], onPick }: { loved?: readonly Kitchen[]; onPick: (c: CuisineKey) => void }) {
  return (
    <View style={styles.grid} testID="out-cuisines">
      {cuisinesInOrder(loved).map((c, i) => (
        <CuisineTile key={c} cuisine={c} index={i} loved={CUISINE_KITCHENS[c].some((k) => loved.includes(k))} onPick={onPick} />
      ))}
    </View>
  );
}

/** A plate that spins a ring of sparks while the lines below take turns. Still with Reduce Motion. */
export function ReadingPlate({ menu }: { menu: boolean }) {
  const reduceMotion = useReduceMotion();
  const [spin] = useState(() => new Animated.Value(0));
  const [line, setLine] = useState(0);
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: duration.outSpin, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    const timer = setInterval(() => setLine((n) => (n + 1) % copy.eatingOut.reading.length), duration.outReadingLine);
    return () => {
      loop.stop();
      clearInterval(timer);
    };
  }, [spin, reduceMotion]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const sparks = [0, 1, 2, 3, 4, 5];
  return (
    <View style={styles.reading} testID="out-reading">
      <View style={styles.plateBox}>
        <Animated.View style={[styles.ring, { transform: [{ rotate }] }]}>
          {sparks.map((i) => (
            <View
              key={i}
              style={[
                styles.spark,
                {
                  backgroundColor: TINTS[i % TINTS.length].tint,
                  transform: [{ rotate: `${i * 60}deg` }, { translateY: -(size.outPlateRing / 2) + spacing.xs }],
                },
              ]}
            />
          ))}
        </Animated.View>
        <LinearGradient colors={gradient.protein} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.plate}>
          <Icon name={menu ? 'camera' : 'restaurant'} tint={color.onPrimary} big />
        </LinearGradient>
      </View>
      <AppText variant="bodyLarge" weight="extrabold" align="center" accessibilityLiveRegion="polite">
        {reduceMotion ? copy.eatingOut.readingMenu : copy.eatingOut.reading[line]}
      </AppText>
    </View>
  );
}

/** A place from "Your spots": what was ordered, and Order again in one tap. */
export function SpotCard({ spot, index, onAgain, onOpen }: { spot: Spot; index: number; onAgain: () => void; onOpen: () => void }) {
  const protein = Math.round(spot.lines.reduce((n, l) => n + l.proteinG, 0));
  return (
    <Pressable testID={`out-spot-${index}`} accessibilityRole="button" accessibilityLabel={spot.place} onPress={onOpen} style={({ pressed }) => [styles.spot, { opacity: pressed ? opacity.pressed : opacity.full }]}>
      <View style={styles.spotTop}>
        <AppText weight="extrabold" numberOfLines={1} style={styles.flex}>
          {spot.place}
        </AppText>
        <AppText variant="small" weight="extrabold" tone="protein">
          {copy.eatingOut.spotProtein(protein)}
        </AppText>
      </View>
      <AppText variant="small" tone="muted" numberOfLines={2}>
        {spot.lines.map((l) => l.name).join(', ')}
      </AppText>
      <Pressable
        testID={`out-spot-${index}-again`}
        accessibilityRole="button"
        accessibilityLabel={copy.eatingOut.againLabel(spot.place, protein)}
        onPress={onAgain}
        hitSlop={size.hitSlop}
        style={({ pressed }) => [styles.againPill, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="repeat" tint={color.onPrimary} small />
        <AppText variant="small" weight="extrabold" tone="onPrimary">
          {copy.eatingOut.again}
        </AppText>
      </Pressable>
    </Pressable>
  );
}

/** The menu camera: fit the menu in the frame, then read it. */
export function MenuCamera({ onShot, onBack }: { onShot: (picture: { uri: string; width: number; height: number }) => void; onBack: () => void }) {
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  async function shoot() {
    if (!camera.current || busy) return;
    setBusy(true);
    playHaptic('select');
    try {
      const picture = await camera.current.takePictureAsync({ quality: 0.8 });
      onShot({ uri: picture.uri, width: picture.width, height: picture.height });
    } catch {
      setBusy(false);
    }
  }
  return (
    <View style={styles.cameraWrap} testID="out-camera">
      <CameraGate>
        <View style={styles.cameraFrame}>
          <CameraView ref={camera} style={styles.camera} facing="back" onCameraReady={() => setReady(true)} />
          <View style={styles.cameraHint} pointerEvents="none">
            <AppText variant="small" weight="extrabold" align="center">
              {copy.eatingOut.cameraHint}
            </AppText>
          </View>
        </View>
        <PrimaryButton testID="out-shoot" label={copy.eatingOut.shoot} onPress={() => void shoot()} disabled={!ready} busy={busy} leading={<Icon name="camera" tint={color.onPrimary} />} />
      </CameraGate>
      <TextLink label={copy.eatingOut.back} onPress={onBack} testID="out-camera-back" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  tileWrap: { width: '23%' },
  tile: {
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xxs,
  },
  tileIcon: { width: size.outTileIcon, height: size.outTileIcon, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  lovedBadge: { position: 'absolute', top: spacing.xxs, right: spacing.xxs },
  reading: { alignItems: 'center', gap: spacing.xl, paddingVertical: spacing.xxl },
  plateBox: { width: size.outPlateRing, height: size.outPlateRing, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: size.outPlateRing, height: size.outPlateRing, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: spacing.sm, height: spacing.sm, borderRadius: radius.pill },
  plate: { width: size.outPlate, height: size.outPlate, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  spot: {
    width: size.outCamera / 2,
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.proteinSoft,
    backgroundColor: color.surfaceRaised,
  },
  spotTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  againPill: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: spacing.xxs,
    marginTop: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.protein,
  },
  cameraWrap: { gap: spacing.md },
  cameraFrame: { height: size.outCamera, borderRadius: radius.xl, overflow: 'hidden', borderWidth: size.borderWidth, borderColor: color.protein, marginBottom: spacing.md },
  camera: { flex: 1 },
  cameraHint: { position: 'absolute', left: 0, right: 0, bottom: spacing.md, alignItems: 'center' },
});
