// One photo, hung like a print: a white mat, a gold hairline, the dish and the
// day underneath. Deleting it takes a second tap; the meal itself stays.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { isoWeekday, toAppDay } from '@core/days.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Screen } from '@/components/Screen.tsx';
import { copy } from '@/copy/en-US.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { removePhoto, useMealPhotos, usePhoto } from '@/photos/mealPhotos.ts';
import type { MealPhoto } from '@/photos/photoIndex.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

/** How the camera holds a phone photo, until the picture says otherwise. */
const PORTRAIT = 3 / 4;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/photos');
}

export function PhotoScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { photos } = useMealPhotos();
  const photo = photos.find((p) => p.id === id) ?? null;
  const [confirming, setConfirming] = useState(false);
  return (
    <Screen
      center
      footer={
        <>
          <SecondaryButton testID="photo-close" label={copy.photos.back} onPress={goBack} />
          {photo ? (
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
          ) : null}
        </>
      }
    >
      {photo ? <Print key={photo.id} photo={photo} /> : null}
    </Screen>
  );
}

function Print({ photo }: { photo: MealPhoto }) {
  const shown = usePhoto(photo);
  const uri = shown?.uri ?? null;
  const timeZone = useTimeZone();
  const [shape, setShape] = useState(PORTRAIT);
  useEffect(() => {
    if (!uri) return;
    let stopped = false;
    Image.getSize(
      uri,
      (width, height) => {
        if (!stopped && width > 0 && height > 0) setShape(width / height);
      },
      () => {},
    );
    return () => {
      stopped = true;
    };
  }, [uri]);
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
