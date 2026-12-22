// Photo: snap, resize to 1024 px, ask Claude (one AI action). The picture holds
// still while it's read, and lights up on the phone meanwhile; Claude always
// reads it as it was taken. Confident: the confirm step. Unsure or unclear: the top
// 3 guesses plus a search box, with the photo still there to look at. A guess is
// never logged without the user's tap, and the photo goes with whatever they pick.

import type { CameraView } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PhotoGuess } from '@core/aiSchemas.ts';
import { type AiLimitScope, limitMessageKey } from '@core/aiLimits.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { preparePhoto, scanPhoto } from '@/log/api.ts';
import { type ConfirmItem, fromPhotoGuess, fromSearchResult } from '@/log/foods.ts';
import { freshenPhoto } from '@/photos/freshen.ts';
import { dropPhoto, type SnappedPhoto, useFreshLight } from '@/photos/mealPhotos.ts';
import { SnapWindow } from '@/screens/photos/SnapWindow.tsx';
import { color, opacity, radius, spacing } from '@/theme/tokens.ts';

import { CameraGate } from './CameraGate.tsx';
import { PhotoStrip } from './PhotoStrip.tsx';
import { SearchPanel } from './SearchPanel.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

type PhotoState =
  | { kind: 'camera' }
  | { kind: 'reading'; still: string | null }
  | { kind: 'unsure'; guesses: PhotoGuess[] }
  | { kind: 'fallback' }
  | { kind: 'limit'; scope: AiLimitScope };

export interface PhotoPanelProps {
  onPick: (item: ConfirmItem) => void;
  /** The small picture that goes with the meal; null when they start over. */
  photo: SnappedPhoto | null;
  onPhoto: (photo: SnappedPhoto | null) => void;
  /** That picture with the restaurant finish, a moment later. */
  onFresh: (uri: string, fresh: string | null) => void;
  isGuest: boolean;
}

export function PhotoPanel({ onPick, photo, onPhoto, onFresh, isGuest }: PhotoPanelProps) {
  const camera = useRef<CameraView>(null);
  const numbersOff = useNumbersOff();
  const freshLight = useFreshLight();
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<PhotoState>({ kind: 'camera' });

  async function snap() {
    if (!camera.current) return;
    setState({ kind: 'reading', still: null });
    try {
      const picture = await camera.current.takePictureAsync({ quality: 0.8 });
      playHaptic('tick');
      setState({ kind: 'reading', still: picture.uri });
      const prepared = await preparePhoto(picture.uri, picture.width, picture.height);
      onPhoto({ uri: prepared.uri });
      setState({ kind: 'reading', still: prepared.uri });
      const lighting = freshenPhoto(picture.uri, picture.width, picture.height).then((fresh) => {
        onFresh(prepared.uri, fresh);
        // The camera's full-size original has done its job.
        dropPhoto({ uri: picture.uri });
      });
      const [result] = await Promise.all([scanPhoto(prepared.base64), lighting]);
      if (result.status === 'limit') setState({ kind: 'limit', scope: result.scope });
      else if (result.status === 'fallback') setState({ kind: 'fallback' });
      else if (result.confident && result.guesses.length > 0) onPick(fromPhotoGuess(result.guesses[0]));
      else if (result.guesses.length > 0) setState({ kind: 'unsure', guesses: result.guesses.slice(0, 3) });
      else setState({ kind: 'fallback' });
    } catch {
      setState({ kind: 'fallback' });
    }
  }

  function startOver() {
    onPhoto(null);
    setReady(false);
    setState({ kind: 'camera' });
  }

  if (state.kind === 'camera' || state.kind === 'reading') {
    const reading = state.kind === 'reading';
    return (
      <CameraGate>
        <View style={styles.wrap}>
          <SnapWindow camera={camera} still={state.kind === 'reading' ? state.still : null} fresh={freshLight ? photo?.fresh : null} reading={reading} onReady={() => setReady(true)} />
          <PrimaryButton
            testID="snap"
            label={copy.log.snap}
            busy={reading}
            busyLabel={copy.log.reading}
            disabled={!ready}
            onPress={() => void snap()}
            leading={reading ? undefined : <Icon name="camera" tint={ready ? color.onPrimary : color.textMuted} />}
          />
        </View>
      </CameraGate>
    );
  }

  return (
    <View style={styles.wrap}>
      {photo ? <PhotoStrip photo={photo} onLeaveOut={() => onPhoto(null)} onAgain={startOver} /> : null}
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
  guess: { backgroundColor: color.surface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xxs },
  limit: { gap: spacing.xs, alignItems: 'flex-start' },
});
