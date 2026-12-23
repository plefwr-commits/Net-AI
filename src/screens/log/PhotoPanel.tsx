// Photo: snap it or choose one you took, resize to 1024 px, ask Claude (one AI action). The picture holds
// still while it's read, and lights up on the phone meanwhile; Claude always
// reads it as it was taken. Confident: the confirm step. Unsure or unclear: the top
// 3 guesses plus a search box, with the photo still there to look at. A guess is
// never logged without the user's tap, and the photo goes with whatever they pick.
// If it never got read, the same photo can be read again in one tap; a slow one
// can be left for the search.

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { PhotoGuess } from '@core/aiSchemas.ts';
import { type AiLimitScope, limitMessageKey } from '@core/aiLimits.ts';

import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { copy } from '@/copy/en-US.ts';
import { preparePhoto, scanPhoto } from '@/log/api.ts';
import { type ConfirmItem, fromPhotoGuess, fromSearchResult } from '@/log/foods.ts';
import { freshenPhoto } from '@/photos/freshen.ts';
import { dropPhoto, type SnappedPhoto, useFreshLight } from '@/photos/mealPhotos.ts';
import type { Picture } from '@/photos/pickPhoto.ts';
import { SnapWindow } from '@/screens/photos/SnapWindow.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, spacing } from '@/theme/tokens.ts';

import { CameraGate } from './CameraGate.tsx';
import { PhotoStrip } from './PhotoStrip.tsx';
import { type SearchExtras, SearchPanel } from './SearchPanel.tsx';
import { PlusLimitLink } from '@/screens/plus/PlusLimitLink.tsx';

type PhotoState =
  | { kind: 'camera' }
  | { kind: 'reading'; still: string }
  | { kind: 'unsure'; guesses: PhotoGuess[] }
  /** It never got read (no signal, a busy server). The photo is still here, so it can be read again. */
  | { kind: 'failed'; image: string }
  /** It was read, and there's no meal in it to see. */
  | { kind: 'no_food' }
  /** The phone couldn't open it. */
  | { kind: 'broken' }
  /** They'd rather search than wait. */
  | { kind: 'searching' }
  | { kind: 'limit'; scope: AiLimitScope };

export interface PhotoPanelProps {
  onPick: (item: ConfirmItem) => void;
  /** The small picture that goes with the meal; null when they start over. */
  photo: SnappedPhoto | null;
  onPhoto: (photo: SnappedPhoto | null) => void;
  /** That picture with the restaurant finish, a moment later. */
  onFresh: (uri: string, fresh: string | null) => void;
  isGuest: boolean;
  search: SearchExtras;
}

export function PhotoPanel({ onPick, photo, onPhoto, onFresh, isGuest, search }: PhotoPanelProps) {
  const numbersOff = useNumbersOff();
  const freshLight = useFreshLight();
  const [state, setState] = useState<PhotoState>({ kind: 'camera' });

  // Bumped whenever they move on, so an answer that arrives late is dropped.
  const request = useRef(0);
  const [slow, setSlow] = useState(false);
  const reading = state.kind === 'reading';

  // Off to another way of logging: a late answer must not pull them back.
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  // Most photos take a few seconds. Past that, say so and offer a way on.
  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => setSlow(true), duration.scanSlow);
    return () => clearTimeout(timer);
  }, [reading]);

  async function ask(image: string, alongside?: Promise<void>) {
    const mine = ++request.current;
    const [result] = await Promise.all([scanPhoto(image), alongside]);
    if (mine !== request.current) return;
    if (result.status === 'limit') setState({ kind: 'limit', scope: result.scope });
    else if (result.status === 'fallback') setState({ kind: 'failed', image });
    else if (result.guesses.length === 0) setState({ kind: 'no_food' });
    else if (result.confident) onPick(fromPhotoGuess(result.guesses[0]));
    else setState({ kind: 'unsure', guesses: result.guesses.slice(0, 3) });
  }

  async function read(picture: Picture) {
    setSlow(false);
    setState({ kind: 'reading', still: picture.uri });
    try {
      const prepared = await preparePhoto(picture.uri, picture.width, picture.height);
      onPhoto({ uri: prepared.uri });
      setState({ kind: 'reading', still: prepared.uri });
      const lighting = freshenPhoto(picture.uri, picture.width, picture.height).then((fresh) => {
        onFresh(prepared.uri, fresh);
        // The full-size picture has done its job (from the library, it's a copy).
        dropPhoto({ uri: picture.uri });
      });
      await ask(prepared.base64, lighting);
    } catch {
      setState({ kind: 'broken' });
    }
  }

  function readAgain(image: string) {
    setSlow(false);
    setState({ kind: 'reading', still: photo?.uri ?? '' });
    void ask(image);
  }

  function startOver() {
    request.current += 1;
    onPhoto(null);
    setState({ kind: 'camera' });
  }

  if (state.kind === 'camera' || state.kind === 'reading') {
    return (
      <CameraGate onPicture={(picture) => void read(picture)}>
        <SnapWindow
          testID="snap"
          label={copy.log.snap}
          still={state.kind === 'reading' && state.still ? state.still : null}
          fresh={freshLight ? photo?.fresh : null}
          reading={reading ? (slow ? copy.log.readingSlow : copy.log.reading) : undefined}
          onPicture={(picture) => void read(picture)}
          onFail={() => setState({ kind: 'broken' })}
        />
        {reading && slow ? (
          <TextLink
            testID="scan-skip"
            label={copy.log.searchInstead}
            onPress={() => {
              request.current += 1;
              setState({ kind: 'searching' });
            }}
          />
        ) : null}
      </CameraGate>
    );
  }

  return (
    <View style={styles.wrap}>
      {photo ? <PhotoStrip photo={photo} onLeaveOut={() => onPhoto(null)} onAgain={state.kind === 'no_food' || state.kind === 'broken' ? undefined : startOver} /> : null}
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
      {state.kind === 'failed' ? (
        <Card testID="scan-failed">
          <AppText variant="bodyLarge" weight="semibold">
            {copy.log.photoFailed}
          </AppText>
          <AppText tone="secondary">{copy.log.photoFailedDetail}</AppText>
          <PrimaryButton testID="scan-again" label={copy.log.readAgain} onPress={() => readAgain(state.image)} />
        </Card>
      ) : null}
      {state.kind === 'no_food' || state.kind === 'broken' ? (
        <Card testID={state.kind === 'broken' ? 'scan-broken' : 'scan-no-food'}>
          <AppText variant="bodyLarge" weight="semibold">
            {state.kind === 'broken' ? copy.log.photoBroken : copy.log.photoNoFood}
          </AppText>
          <AppText tone="secondary">{state.kind === 'broken' ? copy.log.photoBrokenDetail : copy.log.photoNoFoodDetail}</AppText>
          <PrimaryButton testID="scan-another" label={copy.log.takeAnother} onPress={startOver} />
        </Card>
      ) : null}
      {state.kind === 'limit' ? (
        <View style={styles.limit}>
          <AppText testID="scan-limit">{copy.ai[limitMessageKey(state.scope)]}</AppText>
          {isGuest && state.scope === 'guest_lifetime' ? (
            <TextLink label={copy.log.signUp} onPress={() => router.push('/sign-in')} />
          ) : null}
          <PlusLimitLink scope={state.scope} from="scan" />
        </View>
      ) : null}
      <SearchPanel {...search} onPick={(food) => onPick(fromSearchResult(food))} />
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
  guess: { backgroundColor: color.surface, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xxs },
  limit: { gap: spacing.xs, alignItems: 'flex-start' },
}));
