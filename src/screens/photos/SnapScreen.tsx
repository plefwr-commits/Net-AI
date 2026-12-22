// Snap your plate: a photo for a meal that has none (from its portion sheet),
// or for a dish you just cooked (Chef mode). No AI and no uploading: the photo
// goes straight to this phone's own storage. ?meal= the meal's id, ?at= when it
// was eaten, ?name= the dish.

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { FreshLightChip } from '@/components/FreshLight.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { preparePhoto } from '@/log/api.ts';
import { freshenPhoto } from '@/photos/freshen.ts';
import { dropPhoto, useFreshLight } from '@/photos/mealPhotos.ts';
import type { Picture } from '@/photos/pickPhoto.ts';
import { useSnappedPhoto } from '@/photos/useSnappedPhoto.ts';
import { color } from '@/theme/tokens.ts';
import { CameraGate } from '@/screens/log/CameraGate.tsx';

import { SnapWindow } from './SnapWindow.tsx';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function SnapScreen() {
  const params = useLocalSearchParams<{ meal?: string; name?: string; at?: string }>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { photo, setPhoto, setFresh, keep: keepSnapped } = useSnappedPhoto();
  const freshLight = useFreshLight();
  const forMeal = typeof params.meal === 'string' && params.meal !== '';
  const name = params.name ?? '';

  async function take(picture: Picture) {
    setBusy(true);
    setFailed(false);
    try {
      const prepared = await preparePhoto(picture.uri, picture.width, picture.height);
      setPhoto({ uri: prepared.uri });
      setFresh(prepared.uri, await freshenPhoto(picture.uri, picture.width, picture.height));
      dropPhoto({ uri: picture.uri });
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  function keep() {
    if (!photo) return;
    playHaptic('stepDone');
    keepSnapped({ mealId: forMeal ? (params.meal as string) : null, name, at: params.at });
    goBack();
  }

  return (
    <Screen
      close={goBack}
      leaveID="photo-back"
      footer={
        photo ? (
          <>
            <PrimaryButton testID="photo-keep" label={copy.photos.keepIt} busy={busy} onPress={keep} leading={<Icon name="checkmark" tint={color.onPrimary} />} />
            <TextLink testID="photo-again" label={copy.photos.another} onPress={() => setPhoto(null)} />
          </>
        ) : undefined
      }
    >
      <ScreenHeader title={forMeal ? copy.photos.snapTitle : copy.photos.chefTitle} line={forMeal ? copy.photos.snapDetail : copy.photos.chefDetail} />
      <CameraGate onPicture={(picture) => void take(picture)}>
        <SnapWindow
          testID="photo-snap"
          label={copy.photos.snap}
          still={photo?.uri ?? null}
          fresh={freshLight ? photo?.fresh : null}
          busy={busy}
          onPicture={(picture) => void take(picture)}
          onFail={() => setFailed(true)}
        >
          {photo?.fresh ? <FreshLightChip on={freshLight} testID="snap-light" /> : null}
        </SnapWindow>
      </CameraGate>
      {name ? (
        <AppText variant="bodyLarge" weight="semibold" testID="photo-name">
          {name}
        </AppText>
      ) : null}
      {failed ? (
        <AppText tone="secondary" testID="photo-failed">
          {copy.photos.failed}
        </AppText>
      ) : null}
    </Screen>
  );
}
