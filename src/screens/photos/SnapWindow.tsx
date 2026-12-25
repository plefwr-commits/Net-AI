// The one camera in the app: meals, menus and plates all start here. The live
// picture fills the window, with a gold shutter on it, a photo you already took
// on one side and the flash on the other. The picture holds still the moment
// it's taken, then gets the restaurant finish. While a meal is being read, the
// photo is something to watch (BeingRead), and the line on it says what's going on.

import { CameraView } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { BeingRead } from '@/components/BeingRead.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FreshPicture } from '@/components/FreshLight.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { cameraHeight } from '@/home/heroSize.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { type Picture, pickPhoto } from '@/photos/pickPhoto.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** How big the picture is as it lands, before it settles. */
const SETTLE_FROM = 1.08;

export function SnapWindow({
  still = null,
  fresh = null,
  reading,
  hint,
  label,
  testID,
  busy = false,
  onPicture,
  onLibrary,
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
  /** Opens the phone's library itself, to take several at once. */
  onLibrary?: () => void;
  onFail: () => void;
  /** What sits on the picture. */
  children?: ReactNode;
}) {
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [flash, setFlash] = useState(false);
  const [snaps, setSnaps] = useState(0);
  const reduceMotion = useReduceMotion();
  const height = cameraHeight(useWindowDimensions().height);
  const off = !ready || taking || busy;

  async function snap() {
    if (!camera.current) return;
    setTaking(true);
    setSnaps((n) => n + 1);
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
      {/* A photo from the library needs no camera, and may be here before there's leave to use one. */}
      {still && !ready ? null : <CameraView ref={camera} style={styles.fill} facing="back" flash={flash ? 'on' : 'off'} onCameraReady={() => setReady(true)} />}
      {still ? (
        <Settle>
          <Image testID="snap-still" source={{ uri: still }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          {fresh ? <FreshPicture uri={fresh} testID="snap-fresh" /> : null}
        </Settle>
      ) : null}
      {snaps > 0 && !reduceMotion ? <Blink key={snaps} /> : null}
      {still && reading ? <BeingRead height={height} /> : null}
      {reading ? (
        <View style={styles.reading} pointerEvents="none" accessibilityLiveRegion="polite" testID="snap-reading">
          <FadeIn key={reading}>
            <AppText variant="small" weight="semibold" align="center">
              {reading}
            </AppText>
          </FadeIn>
        </View>
      ) : null}
      {still || reading ? null : (
        <LinearGradient colors={gradient.cameraFoot} style={styles.foot}>
          {hint ? (
            <View style={styles.hint}>
              <AppText variant="small" weight="semibold" align="center">
                {hint}
              </AppText>
            </View>
          ) : null}
          <View style={styles.controls}>
            <Side testID={`${testID}-library`} icon="images-outline" label={copy.photos.fromLibrary} disabled={taking || busy} onPress={onLibrary ?? (() => void pick())} />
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

/** The shutter's blink of light, over the live picture. */
function Blink() {
  const [light] = useState(() => new Animated.Value(opacity.glass));
  useEffect(() => {
    const fade = Animated.timing(light, { toValue: opacity.none, duration: duration.shutterBlink, easing: Easing.out(Easing.quad), useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [light]);
  return <Animated.View pointerEvents="none" testID="snap-blink" style={[StyleSheet.absoluteFill, styles.blink, { opacity: light }]} />;
}

/** The picture just taken, settling into the window. */
function Settle({ children }: { children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(reduceMotion ? 1 : SETTLE_FROM));
  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    const settle = Animated.spring(scale, { toValue: 1, friction: 7, tension: 50, useNativeDriver: true });
    settle.start();
    return () => settle.stop();
  }, [scale, reduceMotion]);
  return <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

const styles = sheet(() => ({
  window: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: color.dark },
  fill: { flex: 1 },
  blink: { backgroundColor: color.bright },
  // Words on their own card: a menu is often white, right up to the edges.
  hint: { alignSelf: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: color.surface },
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
