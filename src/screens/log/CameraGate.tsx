// Asks for the camera only when a camera mode is opened. If access is off,
// the user is pointed to settings or to search.

import { useCameraPermissions } from 'expo-camera';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';
import { spacing } from '@/theme/tokens.ts';

export function CameraGate({ children }: { children: ReactNode }) {
  const [permission, requestPermission] = useCameraPermissions();
  if (!permission) return null;
  if (permission.granted) return <>{children}</>;
  return (
    <View style={styles.wrap} testID="camera-gate">
      <AppText tone="secondary">{permission.canAskAgain ? copy.log.cameraNeeded : copy.log.cameraBlocked}</AppText>
      {permission.canAskAgain ? <SecondaryButton label={copy.log.allowCamera} onPress={() => void requestPermission()} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, paddingVertical: spacing.lg },
});
