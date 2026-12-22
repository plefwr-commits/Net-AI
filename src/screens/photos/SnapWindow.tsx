// The camera window every photo starts from: the live camera, then the picture
// held still the moment it's taken. While a meal is being read, a band of light
// runs down the photo (still, with Reduce Motion).

import { CameraView } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { type RefObject, useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, radius, size } from '@/theme/tokens.ts';

export function SnapWindow({
  camera,
  still,
  reading = false,
  onReady,
}: {
  camera: RefObject<CameraView | null>;
  /** The picture just taken; null while the camera is live. */
  still: string | null;
  reading?: boolean;
  onReady: () => void;
}) {
  return (
    <View style={styles.window}>
      <CameraView ref={camera} style={styles.fill} facing="back" onCameraReady={onReady} />
      {still ? <Image testID="snap-still" source={{ uri: still }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      {still && reading ? <ReadingLight /> : null}
    </View>
  );
}

function ReadingLight() {
  const reduceMotion = useReduceMotion();
  const [run] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.timing(run, { toValue: 1, duration: duration.shine, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [run, reduceMotion]);
  if (reduceMotion) return null;
  const top = run.interpolate({ inputRange: [0, 1], outputRange: [-size.photoScan, size.cameraHeight] });
  return (
    <Animated.View pointerEvents="none" testID="reading-light" style={[styles.light, { transform: [{ translateY: top }] }]}>
      <LinearGradient colors={gradient.shine} style={styles.fill} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: { height: size.cameraHeight, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.dark },
  fill: { flex: 1 },
  light: { position: 'absolute', left: 0, right: 0, top: 0, height: size.photoScan },
});
