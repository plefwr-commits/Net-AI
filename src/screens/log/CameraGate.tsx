// Asks for the camera only when a camera is opened, on a card as big as the
// camera that will take its place. A photo already on the phone needs no
// permission, so where one would do it's offered here too. With access off, the
// way to the phone's own settings is one tap.

import { useCameraPermissions } from 'expo-camera';
import type { ReactNode } from 'react';
import { Linking, Platform, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { cameraHeight } from '@/home/heroSize.ts';
import { type Picture, pickPhoto } from '@/photos/pickPhoto.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function CameraGate({ children, onPicture }: { children: ReactNode; onPicture?: (picture: Picture) => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const minHeight = cameraHeight(useWindowDimensions().height);
  if (!permission) return <View style={{ minHeight }} />;
  if (permission.granted) return <>{children}</>;
  async function pick() {
    const picture = await pickPhoto();
    if (picture) onPicture?.(picture);
  }
  return (
    <View style={[styles.card, { minHeight }]} testID="camera-gate">
      <View style={styles.tile}>
        <Icon name="camera" tint={color.accent} big />
      </View>
      <AppText tone="secondary" align="center">
        {permission.canAskAgain ? copy.log.cameraNeeded : copy.log.cameraBlocked}
      </AppText>
      <View style={styles.actions}>
        {permission.canAskAgain ? <PrimaryButton testID="camera-allow" label={copy.log.allowCamera} onPress={() => void requestPermission()} /> : null}
        {!permission.canAskAgain && Platform.OS !== 'web' ? <PrimaryButton testID="camera-settings" label={copy.voice.openSettings} onPress={() => void Linking.openSettings()} /> : null}
        {onPicture ? <TextLink testID="camera-gate-library" label={copy.photos.fromLibrary} onPress={() => void pick()} /> : null}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  tile: { width: size.welcomeTile, height: size.welcomeTile, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceRaised },
  actions: { alignSelf: 'stretch', gap: spacing.xs },
}));
