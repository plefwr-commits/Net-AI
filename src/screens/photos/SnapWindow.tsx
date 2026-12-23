// The one camera in the app: meals, menus and plates all start here. The live
// picture fills the window, with a gold shutter on it, a photo you already took
// on one side and the flash on the other. The picture holds still the moment
// it's taken, then gets the restaurant finish. While a meal is being read, a
// band of light runs down the photo (still, with Reduce Motion).

import { CameraView } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { FreshPicture } from '@/components/FreshLight.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { cameraHeight } from '@/home/heroSize.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { type Picture, pickPhoto } from '@/photos/pickPhoto.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function SnapWindow({
  still = null,
  fresh = null,
  reading,
  hint,
  label,
  testID,
  busy = false,
  onPicture,
  onFail,
  children,
}: {
  /** The picture just taken; null while the camera is live. */
  still?: string | null;
  /** The same picture with the restaurant finish, once it's ready. */
  fresh?: string | null;
  /** What's happening while the picture is read. */
  reading?: string;
  /** A short line over the shutter. */
  hint?: string;
  /** What the shutter does, for a screen reader. */
  label: string;
  /** The shutter's. The photo library button adds "-library", the flash "-flash". */
  testID: string;
  busy?: boolean;
  onPicture: (picture: Picture) => void;
  onFail: () => void;
  /** What sits on the picture. */
  children?: ReactNode;
}) {
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [flash, setFlash] = useState(false);
  const height = cameraHeight(useWindowDimensions().height);
  const off = !ready || taking || busy;

  async function snap() {
    if (!camera.current) return;
    setTaking(true);
    try {
      const picture = await camera.current.takePictureAsync({ quality: 0.8 });
      playHaptic('tick');
      onPicture({ uri: picture.uri, width: picture.width, height: picture.height });
    } catch {
      onFail();
    }
    setTaking(false);
  }

  async function pick() {
    const picture = await pickPhoto();
    if (picture) onPicture(picture);
  }

  return (
    <View style={[styles.window, { height }]}>
      <CameraView ref={camera} style={styles.fill} facing="back" flash={flash ? 'on' : 'off'} onCameraReady={() => setReady(true)} />
      {still ? <Image testID="snap-still" source={{ uri: still }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      {still && fresh ? <FreshPicture uri={fresh} testID="snap-fresh" /> : null}
      {still && reading ? <ReadingLight height={height} /> : null}
      {reading ? (
        <View style={styles.reading} pointerEvents="none" accessibilityLiveRegion="polite" testID="snap-reading">
          <AppText variant="small" weight="semibold" align="center">
            {reading}
          </AppText>
        </View>
      ) : null}
      {still || reading ? null : (
        <LinearGradient colors={gradient.cameraFoot} style={styles.foot}>
          {hint ? (
            <AppText variant="small" weight="semibold" tone="onDark" align="center">
              {hint}
            </AppText>
          ) : null}
          <View style={styles.controls}>
            <Side testID={`${testID}-library`} icon="images-outline" label={copy.photos.fromLibrary} disabled={taking || busy} onPress={() => void pick()} />
            <Pressable
              testID={testID}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ disabled: off, busy: taking || busy }}
              aria-disabled={off}
              disabled={off}
              onPress={() => void snap()}
              style={({ pressed }) => [styles.shutter, { backgroundColor: off ? color.primaryDisabled : pressed ? color.primaryPressed : color.primary }]}
            >
              <Icon name="camera" tint={off ? color.textMuted : color.onPrimary} />
            </Pressable>
            {Platform.OS === 'web' ? (
              <View style={styles.side} />
            ) : (
              <Side
                testID={`${testID}-flash`}
                icon={flash ? 'flash' : 'flash-off-outline'}
                label={flash ? copy.photos.flashOff : copy.photos.flashOn}
                on={flash}
                disabled={taking || busy}
                onPress={() => setFlash((was) => !was)}
              />
            )}
          </View>
        </LinearGradient>
      )}
      {children}
    </View>
  );
}

function Side({ testID, icon, label, on = false, disabled, onPress }: { testID: string; icon: IconName; label: string; on?: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={spacing.xs}
      onPress={() => {
        playHaptic('select');
        onPress();
      }}
      style={({ pressed }) => [styles.side, on ? styles.sideOn : styles.sideOff, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name={icon} tint={color.text} />
    </Pressable>
  );
}

function ReadingLight({ height }: { height: number }) {
  const reduceMotion = useReduceMotion();
  const [run] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.timing(run, { toValue: 1, duration: duration.shine, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [run, reduceMotion]);
  if (reduceMotion) return null;
  const top = run.interpolate({ inputRange: [0, 1], outputRange: [-size.photoScan, height] });
  return (
    <Animated.View pointerEvents="none" testID="reading-light" style={[styles.light, { transform: [{ translateY: top }] }]}>
      <LinearGradient colors={gradient.shine} style={styles.fill} />
    </Animated.View>
  );
}

const styles = sheet(() => ({
  window: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: color.dark },
  fill: { flex: 1 },
  light: { position: 'absolute', left: 0, right: 0, top: 0, height: size.photoScan },
  reading: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
  },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: spacing.xxl, paddingBottom: spacing.lg, gap: spacing.md },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  shutter: {
    width: size.shutter,
    height: size.shutter,
    borderRadius: radius.pill,
    borderWidth: size.shutterRim,
    borderColor: color.bright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  side: { width: size.shutterSide, height: size.shutterSide, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sideOff: { backgroundColor: color.surface },
  sideOn: { backgroundColor: color.chosen },
}));
