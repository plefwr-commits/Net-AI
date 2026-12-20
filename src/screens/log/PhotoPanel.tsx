// Photo: snap, resize to 1024 px, ask Claude (one AI action). Confident: the
// confirm step. Unsure or unclear: the top 3 guesses plus a search box. A
// guess is never logged without the user's tap.

import { CameraView } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PhotoGuess } from '@core/aiSchemas.ts';
import { type AiLimitScope, limitMessageKey } from '@core/aiLimits.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';
import { preparePhoto, scanPhoto } from '@/log/api.ts';
import { type ConfirmItem, fromPhotoGuess, fromSearchResult } from '@/log/foods.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { CameraGate } from './CameraGate.tsx';
import { SearchPanel } from './SearchPanel.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

type PhotoState =
  | { kind: 'camera' }
  | { kind: 'reading' }
  | { kind: 'unsure'; guesses: PhotoGuess[] }
  | { kind: 'fallback' }
  | { kind: 'limit'; scope: AiLimitScope };

export function PhotoPanel({ onPick, isGuest }: { onPick: (item: ConfirmItem) => void; isGuest: boolean }) {
  const camera = useRef<CameraView>(null);
  const numbersOff = useNumbersOff();
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<PhotoState>({ kind: 'camera' });

  async function snap() {
    if (!camera.current) return;
    setState({ kind: 'reading' });
    try {
      const picture = await camera.current.takePictureAsync({ quality: 0.8 });
      const base64 = await preparePhoto(picture.uri, picture.width, picture.height);
      const result = await scanPhoto(base64);
      if (result.status === 'limit') setState({ kind: 'limit', scope: result.scope });
      else if (result.status === 'fallback') setState({ kind: 'fallback' });
      else if (result.confident && result.guesses.length > 0) onPick(fromPhotoGuess(result.guesses[0]));
      else if (result.guesses.length > 0) setState({ kind: 'unsure', guesses: result.guesses.slice(0, 3) });
      else setState({ kind: 'fallback' });
    } catch {
      setState({ kind: 'fallback' });
    }
  }

  if (state.kind === 'camera' || state.kind === 'reading') {
    return (
      <CameraGate>
        <View style={styles.wrap}>
          <CameraView ref={camera} style={styles.camera} facing="back" onCameraReady={() => setReady(true)} />
          <PrimaryButton
            testID="snap"
            label={copy.log.snap}
            busy={state.kind === 'reading'}
            busyLabel={copy.log.reading}
            disabled={!ready}
            onPress={() => void snap()}
          />
        </View>
      </CameraGate>
    );
  }

  return (
    <View style={styles.wrap}>
      {state.kind === 'unsure' ? (
        <>
          <AppText tone="secondary">{copy.log.pickClosest}</AppText>
          {state.guesses.map((guess, i) => (
            <Pressable
              key={`${guess.food_name}-${i}`}
              testID={`guess-${i}`}
              accessibilityRole="button"
              onPress={() => onPick(fromPhotoGuess(guess))}
              style={({ pressed }) => [styles.guess, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <AppText variant="body" weight="semibold">
                {guess.food_name}
              </AppText>
              <AppText variant="small" tone="secondary">
                {numbersOff ? guess.portion : `${guess.portion}, ${copy.home.mealNumbers(guess.calories, guess.protein_g)}`}
              </AppText>
            </Pressable>
          ))}
        </>
      ) : null}
      {state.kind === 'fallback' ? <AppText tone="secondary">{copy.log.photoFallback}</AppText> : null}
      {state.kind === 'limit' ? (
        <View style={styles.limit}>
          <AppText testID="scan-limit">{copy.ai[limitMessageKey(state.scope)]}</AppText>
          {isGuest && state.scope === 'guest_lifetime' ? (
            <TextLink label={copy.log.signUp} onPress={() => router.push('/sign-in')} />
          ) : null}
          <PlusLimitLink scope={state.scope} from="scan" />
        </View>
      ) : null}
      <SearchPanel onPick={(food) => onPick(fromSearchResult(food))} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  camera: { height: size.cameraHeight, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.backgroundDeep },
  guess: { backgroundColor: color.surface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xxs },
  limit: { gap: spacing.xs, alignItems: 'flex-start' },
});
