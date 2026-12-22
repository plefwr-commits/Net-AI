// One photo, hung like a print: a white mat, a gold hairline, the dish and the
// day underneath. A photo kept as the camera took it can get the restaurant finish: it's
// shown first, and only swapped on "Keep it". Deleting takes a second tap; the
// meal itself stays.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { isoWeekday, toAppDay } from '@core/days.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FreshPicture } from '@/components/FreshLight.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { freshenPhoto } from '@/photos/freshen.ts';
import { dropPhoto, relightPhoto, removePhoto, useMealPhotos, usePhoto } from '@/photos/mealPhotos.ts';
import type { MealPhoto } from '@/photos/photoIndex.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

/** How the camera holds a phone photo, until the picture says otherwise. */
const PORTRAIT = 3 / 4;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/photos');
}

interface Size {
  width: number;
  height: number;
}

type Relight = { kind: 'off' } | { kind: 'working' } | { kind: 'shown'; uri: string } | { kind: 'failed' };

export function PhotoScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { photos } = useMealPhotos();
  const photo = photos.find((p) => p.id === id) ?? null;
  return photo ? <OnePhoto key={photo.id} photo={photo} /> : <Screen center footer={<SecondaryButton testID="photo-close" label={copy.photos.back} onPress={goBack} />}>{null}</Screen>;
}

function OnePhoto({ photo }: { photo: MealPhoto }) {
  const uri = usePhoto(photo)?.uri ?? null;
  const [size, setSize] = useState<Size | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [relight, setRelight] = useState<Relight>({ kind: 'off' });
  // The new picture until it's kept: thrown away if the screen closes first.
  const waiting = useRef<string | null>(null);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      if (waiting.current) dropPhoto({ uri: waiting.current });
      waiting.current = null;
    };
  }, []);

  useEffect(() => {
    if (!uri) return;
    let stopped = false;
    Image.getSize(
      uri,
      (width, height) => {
        if (!stopped && width > 0 && height > 0) setSize({ width, height });
      },
      () => {},
    );
    return () => {
      stopped = true;
    };
  }, [uri]);

  async function tryIt() {
    if (!uri || !size) return;
    setRelight({ kind: 'working' });
    const fresh = await freshenPhoto(uri, size.width, size.height);
    if (!open.current) {
      if (fresh) dropPhoto({ uri: fresh });
      return;
    }
    waiting.current = fresh;
    if (fresh) playHaptic('tick');
    setRelight(fresh ? { kind: 'shown', uri: fresh } : { kind: 'failed' });
  }

  function leaveIt() {
    if (waiting.current) dropPhoto({ uri: waiting.current });
    waiting.current = null;
    setRelight({ kind: 'off' });
  }

  async function keepIt() {
    const fresh = waiting.current;
    if (!fresh) return;
    waiting.current = null;
    playHaptic('stepDone');
    const newId = await relightPhoto(photo.id, fresh);
    if (newId) router.setParams({ id: newId });
    else if (open.current) setRelight({ kind: 'failed' });
  }

  return (
    <Screen
      center
      footer={
        relight.kind === 'shown' ? (
          <>
            <PrimaryButton testID="photo-relight-keep" label={copy.photos.keepIt} onPress={() => void keepIt()} />
            <TextLink testID="photo-relight-leave" label={copy.photos.relightLeave} onPress={leaveIt} />
          </>
        ) : (
          <>
            {!photo.fresh && size && relight.kind !== 'failed' ? (
              <SecondaryButton testID="photo-relight" label={copy.photos.relight} disabled={relight.kind === 'working'} leading={<Icon name="sunny-outline" />} onPress={() => void tryIt()} />
            ) : null}
            <SecondaryButton testID="photo-close" label={copy.photos.back} onPress={goBack} />
            <TextLink
              tone="muted"
              testID="photo-delete"
              label={confirming ? copy.photos.removeConfirm : copy.photos.remove}
              onPress={() => {
                if (!confirming) {
                  setConfirming(true);
                  return;
                }
                goBack();
                removePhoto(photo.id);
              }}
            />
          </>
        )
      }
    >
      <Print photo={photo} uri={uri} fresh={relight.kind === 'shown' ? relight.uri : null} shape={size ? size.width / size.height : PORTRAIT} />
      {relight.kind === 'failed' ? (
        <AppText tone="secondary" align="center" testID="photo-relight-failed">
          {copy.photos.relightFailed}
        </AppText>
      ) : null}
    </Screen>
  );
}

function Print({ photo, uri, fresh, shape }: { photo: MealPhoto; uri: string | null; fresh: string | null; shape: number }) {
  const timeZone = useTimeZone();
  const day = toAppDay(photo.at, timeZone).date;
  const [, month, date] = day.split('-').map(Number);
  return (
    <View style={styles.print}>
      <View style={styles.mat}>
        <View style={[styles.picture, { aspectRatio: shape }]} accessible accessibilityRole="image" accessibilityLabel={copy.photos.of(photo.name)}>
          {uri ? (
            <FadeIn style={StyleSheet.absoluteFill}>
              <Image testID="photo-big" source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
            </FadeIn>
          ) : null}
          {fresh ? <FreshPicture uri={fresh} testID="photo-relit" /> : null}
        </View>
      </View>
      <View style={styles.words}>
        <AppText variant="title" weight="bold" align="center" accessibilityRole="header" testID="photo-title">
          {photo.name}
        </AppText>
        <AppText tone="secondary" align="center">
          {copy.days.title(copy.weekdays[isoWeekday(day) - 1], copy.monthsLong[month - 1], date)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  print: { gap: spacing.lg },
  mat: { padding: size.photoMat, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.borderGold, backgroundColor: color.surface },
  picture: { width: '100%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surfaceRaised },
  words: { gap: spacing.xxs },
});
