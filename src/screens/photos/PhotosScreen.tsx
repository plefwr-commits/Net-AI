// Your plates: every meal you snapped, as a wall of real food, month by month.
// The newest three of a month open with a big one. The pictures come from this
// phone, so the wall needs no network. The switch to stop keeping photos and
// "Delete all my photos" live here too, with the light they're kept in.

import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { toAppDay } from '@core/days.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PhotoCell, PhotoRow } from '@/components/PhotoCell.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { SoftEdges, useBeyond } from '@/components/SoftEdge.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { copy } from '@/copy/en-US.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { removeAllPhotos, setFreshLight, setKeepPhotos, useMealPhotos } from '@/photos/mealPhotos.ts';
import { type MealPhoto, PHOTOS_KEPT, photosByMonth } from '@/photos/photoIndex.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

type WallRow = { kind: 'month'; key: string; title: string } | { kind: 'row'; key: string; photos: MealPhoto[]; big: boolean };

function wallRows(photos: readonly MealPhoto[], timeZone: string): WallRow[] {
  const rows: WallRow[] = [];
  for (const { month, photos: inMonth } of photosByMonth(photos, (at) => toAppDay(at, timeZone).date)) {
    const [year, m] = month.split('-').map(Number);
    rows.push({ kind: 'month', key: month, title: `${copy.monthsLong[m - 1]} ${year}` });
    for (let i = 0; i < inMonth.length; i += 3) {
      const three = inMonth.slice(i, i + 3);
      rows.push({ kind: 'row', key: three[0].id, photos: three, big: i === 0 && three.length === 3 });
    }
  }
  return rows;
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/progress');
}

export function PhotosScreen() {
  const { ready, keep, fresh, photos } = useMealPhotos();
  const timeZone = useTimeZone();
  const [confirming, setConfirming] = useState(false);
  const { beyond, watch } = useBeyond();
  const rows = wallRows(photos, timeZone);
  return (
    <Screen
      scroll={false}
      footer={
        <>
          <PrimaryButton testID="photos-snap" label={copy.photos.snapMeal} onPress={() => router.push('/log')} leading={<Icon name="camera" tint={color.onPrimary} />} />
          <TextLink testID="photos-back" label={copy.photos.back} onPress={goBack} />
        </>
      }
    >
      <SoftEdges beyond={beyond}>
        <FlatList
          {...watch}
          testID="photo-wall"
          style={styles.flex}
          showsVerticalScrollIndicator={false}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item }) => (item.kind === 'month' ? <Month title={item.title} /> : <Row photos={item.photos} big={item.big} />)}
          ListHeaderComponent={
            <ScreenHeader title={copy.photos.title} line={copy.photos.subtitle} />
          }
          ListEmptyComponent={
            ready ? (
              <View style={styles.empty} testID="photos-empty">
                <View style={styles.emptyFrame}>
                  <Icon name="camera-outline" big />
                </View>
                <AppText variant="bodyLarge" weight="semibold" align="center">
                  {copy.photos.emptyTitle}
                </AppText>
                <AppText tone="secondary" align="center">
                  {copy.photos.emptyBody}
                </AppText>
              </View>
            ) : undefined
          }
          ListFooterComponent={
            ready ? (
              <View style={styles.foot}>
                <Toggle testID="photos-keep" label={copy.photos.keep} detail={copy.photos.keepDetail} value={keep} onChange={(on) => void setKeepPhotos(on)} />
                {keep ? <Toggle testID="photos-fresh" label={copy.photos.freshToggle} detail={copy.photos.freshDetail} value={fresh} onChange={(on) => void setFreshLight(on)} /> : null}
                {photos.length > 0 ? (
                  <>
                    <AppText variant="small" tone="secondary">
                      {copy.photos.keepsLatest(PHOTOS_KEPT)}
                    </AppText>
                    <TextLink
                      inline
                      tone="muted"
                      testID="photos-delete-all"
                      label={confirming ? copy.photos.removeAllConfirm(photos.length) : copy.photos.removeAll}
                      onPress={() => {
                        if (confirming) removeAllPhotos();
                        setConfirming(!confirming);
                      }}
                    />
                  </>
                ) : null}
              </View>
            ) : undefined
          }
        />
      </SoftEdges>
    </Screen>
  );
}

function Month({ title }: { title: string }) {
  return (
    <AppText variant="small" weight="semibold" tone="secondary" style={styles.month}>
      {title}
    </AppText>
  );
}

function Row({ photos, big }: { photos: MealPhoto[]; big: boolean }) {
  if (big) {
    return (
      <View style={styles.row}>
        <View style={styles.two}>
          <PhotoCell photo={photos[0]} />
        </View>
        <View style={styles.stack}>
          <PhotoCell photo={photos[1]} fill />
          <PhotoCell photo={photos[2]} fill />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.gapBelow}>
      <PhotoRow photos={photos} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  month: { paddingTop: spacing.lg, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, paddingBottom: spacing.sm },
  gapBelow: { paddingBottom: spacing.sm },
  two: { flex: 2 },
  stack: { flex: 1, gap: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  emptyFrame: {
    width: size.badge,
    height: size.badge,
    marginBottom: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: { gap: spacing.lg, paddingTop: spacing.xl },
});
